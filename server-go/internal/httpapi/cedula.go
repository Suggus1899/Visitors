package httpapi

import (
	"errors"
	"fmt"
	"net/http"
	"sort"

	"github.com/Suggus1899/Visitors/server-go/internal/security"
	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// changeCedula corrects a mistyped identity number. Every reference to the identity
// (profile, visits, privacy requests, search index) moves inside one transaction.
func (a *App) changeCedula(w http.ResponseWriter, r *http.Request) {
	var b struct {
		NewCedula    string `json:"newCedula"`
		EditPassword string `json:"editPassword"`
	}
	if !decode(w, r, &b) {
		return
	}
	if !a.validEdit(b.EditPassword) {
		failure(w, 403, "INVALID_EDIT_PASSWORD", "Contraseña de edición incorrecta")
		return
	}
	current, e := normalizeCedula(chi.URLParam(r, "cedula"))
	if e != nil {
		failure(w, 400, "VALIDATION_ERROR", e.Error())
		return
	}
	next, e := normalizeCedula(b.NewCedula)
	if e != nil {
		failure(w, 400, "VALIDATION_ERROR", "La nueva cédula es inválida")
		return
	}
	if next == current {
		failure(w, 400, "VALIDATION_ERROR", "La nueva cédula es igual a la actual")
		return
	}
	oldHash := security.IdentityHash(a.Config.EncryptionKey, current)
	newHash := security.IdentityHash(a.Config.EncryptionKey, next)
	tx, e := a.Pool.Begin(r.Context())
	if e != nil {
		a.serverError(w, e)
		return
	}
	defer tx.Rollback(r.Context())
	// Same lock as check-in and cancellation; taken in a fixed order so two corrections cannot deadlock.
	locks := []string{oldHash, newHash}
	sort.Strings(locks)
	for _, hash := range locks {
		if _, e = tx.Exec(r.Context(), `SELECT pg_advisory_xact_lock(hashtextextended($1,0))`, hash); e != nil {
			a.serverError(w, e)
			return
		}
	}
	q := a.Queries.WithTx(tx)
	v, e := q.LockVisitor(r.Context(), oldHash)
	if e != nil {
		a.visitorError(w, e)
		return
	}
	var taken bool
	if e = tx.QueryRow(r.Context(), `SELECT EXISTS(SELECT 1 FROM "Visitors" WHERE cedula=$1)`, newHash).Scan(&taken); e != nil {
		a.serverError(w, e)
		return
	}
	if taken {
		failure(w, 409, "CEDULA_EXISTS", "Ya existe un visitante con esa cédula")
		return
	}
	encrypted, e := security.Encrypt(a.Config.EncryptionKey, next)
	if e != nil {
		a.serverError(w, e)
		return
	}
	oldValue, e := security.Encrypt(a.Config.EncryptionKey, current)
	if e != nil {
		a.serverError(w, e)
		return
	}
	for _, statement := range []struct {
		sql  string
		args []any
	}{
		{`UPDATE "Visitors" SET cedula=$2,encrypted_cedula=$3,"updatedAt"=now() WHERE id=$1`, []any{v.ID, newHash, encrypted}},
		{`UPDATE "Visits" SET visitor_cedula=$3,"updatedAt"=now() WHERE visitor_id=$1 OR visitor_cedula=$2`, []any{v.ID, oldHash, newHash}},
		{`UPDATE "ArcoRequests" SET "subjectCedulaHash"=$2,"subjectCedulaEncrypted"=CASE WHEN "subjectCedulaEncrypted" IS NULL THEN NULL ELSE $3 END,"updatedAt"=now() WHERE "subjectCedulaHash"=$1`, []any{oldHash, newHash, encrypted}},
		{`INSERT INTO "VisitorEditHistories"("visitorId",field,"oldValue","newValue","editedBy","editedByUsername","editedAt","createdAt") VALUES($1,'cedula',$2,$3,$4,$5,now(),now())`, []any{v.ID, oldValue, encrypted, actor(r).ID, actor(r).Username}},
	} {
		if _, e = tx.Exec(r.Context(), statement.sql, statement.args...); e != nil {
			break
		}
	}
	if e == nil {
		e = a.indexVisitor(r.Context(), tx, v.ID)
	}
	if e == nil {
		e = a.audit(r.Context(), q, r, actor(r), "VISITOR_CEDULA_CHANGED", "Visitor", fmt.Sprint(v.ID))
	}
	if e == nil {
		e = tx.Commit(r.Context())
	}
	var pg *pgconn.PgError
	if errors.As(e, &pg) && pg.Code == "23505" {
		failure(w, 409, "CEDULA_EXISTS", "Ya existe un visitante con esa cédula")
		return
	}
	if e != nil {
		a.serverError(w, e)
		return
	}
	a.publish("visit:visitor-updated", 0)
	updated, e := a.Queries.FindVisitorByID(r.Context(), v.ID)
	if e != nil {
		a.visitorError(w, e)
		return
	}
	data, e := a.visitorDTO(updated)
	if e != nil {
		a.serverError(w, e)
		return
	}
	success(w, data)
}
