package httpapi

import (
	"context"
	"encoding/json"
	"fmt"
	"github.com/Suggus1899/Visitors/server-go/internal/security"
	"testing"
	"time"
)

func TestRetentionRemovesCancelledVisitsAndOrphanHistoryIntegration(t *testing.T) {
	a, h := integrationApp(t)
	_, name, pw := fixtureUser(t, a, "operador", false)
	token := loginFixture(t, h, name, pw)["accessToken"].(string)
	fixtureUser(t, a, "root", false) // retention audits as root
	ctx := context.Background()
	cedula := "V-98989501"
	id := createVisit(t, a, h, cedula, "waiting", token)
	if s, r := request(t, h, "POST", fmt.Sprintf("/api/v1/visits/%d/cancel", id), `{"reason":"Prueba de retención"}`, token); s != 200 {
		t.Fatal("cancel", s, r)
	}
	old := time.Now().AddDate(0, 0, -61)
	hash := security.IdentityHash(a.Config.EncryptionKey, cedula)
	var visitorID int32
	if e := a.Pool.QueryRow(ctx, `UPDATE "Visitors" SET "createdAt"=$2,"updatedAt"=$2 WHERE cedula=$1 RETURNING id`, hash, old).Scan(&visitorID); e != nil {
		t.Fatal(e)
	}
	if _, e := a.Pool.Exec(ctx, `UPDATE "Visits" SET "createdAt"=$2,"updatedAt"=$2 WHERE id=$1`, id, old); e != nil {
		t.Fatal(e)
	}
	var historyID int32
	if e := a.Pool.QueryRow(ctx, `INSERT INTO "VisitorEditHistories"("visitorId","visitId",field,"oldValue","newValue","editedBy","editedByUsername","editedAt","createdAt") VALUES($1,$2,'firstName','ENC:old','ENC:new',1,'fixture',$3,$3) RETURNING id`, visitorID, id, old).Scan(&historyID); e != nil {
		t.Fatal(e)
	}
	t.Cleanup(func() { a.Pool.Exec(context.Background(), `DELETE FROM "VisitorEditHistories" WHERE id=$1`, historyID) })

	a.Config.RetentionEnabled, a.Config.DataRetentionDays, a.Config.AuditRetentionDays = true, 60, 365
	if _, e := a.Retention(ctx, time.Now()); e != nil {
		t.Fatal(e)
	}
	var visits, visitors, histories int
	if e := a.Pool.QueryRow(ctx, `SELECT (SELECT count(*) FROM "Visits" WHERE id=$1),(SELECT count(*) FROM "Visitors" WHERE id=$2),(SELECT count(*) FROM "VisitorEditHistories" WHERE id=$3)`, id, visitorID, historyID).Scan(&visits, &visitors, &histories); e != nil {
		t.Fatal(e)
	}
	if visits+visitors+histories != 0 {
		t.Fatal("retention kept cancelled visit, visitor or edit history", visits, visitors, histories)
	}
}

func TestArcoAccessReturnsEveryVisitIntegration(t *testing.T) {
	a, h := integrationApp(t)
	_, name, pw := fixtureUser(t, a, "admin", false)
	token := loginFixture(t, h, name, pw)["accessToken"].(string)
	cedula := "V-98989502"
	id := createVisit(t, a, h, cedula, "active", token)
	if s, _ := request(t, h, "POST", fmt.Sprintf("/api/v1/visits/%d/checkout", id), "", token); s != 200 {
		t.Fatal("checkout", s)
	}
	if _, e := a.Pool.Exec(context.Background(), `INSERT INTO "Visits"(visitor_cedula,visitor_id,purpose,person_to_visit,status,check_in_time,check_out_time,"createdAt","updatedAt") SELECT visitor_cedula,visitor_id,purpose,person_to_visit,'completed',check_in_time-(g||' days')::interval,check_out_time-(g||' days')::interval,"createdAt","updatedAt" FROM "Visits", generate_series(1,60) g WHERE id=$1`, id); e != nil {
		t.Fatal(e)
	}
	status, response := request(t, h, "GET", "/api/v1/privacy/subjects/"+cedula, "", token)
	if status != 200 {
		t.Fatal(status, response)
	}
	if got := len(data(t, response).(map[string]any)["visits"].([]any)); got != 61 {
		t.Fatal("access request truncated", got)
	}
}

func TestArcoRectificationIntegration(t *testing.T) {
	a, h := integrationApp(t)
	_, name, pw := fixtureUser(t, a, "operador", false)
	token := loginFixture(t, h, name, pw)["accessToken"].(string)
	cedula := "V-98989503"
	createVisit(t, a, h, cedula, "active", token)
	path := "/api/v1/privacy/subjects/" + cedula
	body := func(fields map[string]any) string {
		raw, _ := json.Marshal(fields)
		return string(raw)
	}
	if s, _ := request(t, h, "PATCH", path, body(map[string]any{"editPassword": a.Config.EditPassword, "isBlocked": true}), token); s != 400 {
		t.Fatal("rectification accepted a field outside its allowlist", s)
	}
	if s, _ := request(t, h, "PATCH", path, body(map[string]any{"editPassword": "incorrecta", "firstName": "Rectificado"}), token); s != 403 {
		t.Fatal("rectification without the edit password", s)
	}
	if s, r := request(t, h, "PATCH", path, body(map[string]any{"editPassword": a.Config.EditPassword, "firstName": "Rectificado"}), token); s != 200 {
		t.Fatal("rectification", s, r)
	}
	_, response := request(t, h, "GET", "/api/v1/visitors/"+cedula, "", token)
	if first := data(t, response).(map[string]any)["firstName"]; first != "Rectificado" {
		t.Fatal("rectified name not stored", first)
	}
}
