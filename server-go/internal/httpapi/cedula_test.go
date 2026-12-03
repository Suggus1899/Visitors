package httpapi

import (
	"context"
	"encoding/json"
	"testing"

	"github.com/Suggus1899/Visitors/server-go/internal/security"
)

func TestChangeCedulaIntegration(t *testing.T) {
	a, h := integrationApp(t)
	_, name, pw := fixtureUser(t, a, "operador", false)
	token := loginFixture(t, h, name, pw)["accessToken"].(string)
	wrong, other, fixed := "V-98989504", "V-98989505", "E-98989506"
	createVisit(t, a, h, wrong, "active", token)
	createVisit(t, a, h, other, "waiting", token)
	t.Cleanup(func() {
		hash := security.IdentityHash(a.Config.EncryptionKey, fixed)
		for _, statement := range []string{
			`DELETE FROM "VisitorEditHistories" WHERE "visitorId" IN (SELECT id FROM "Visitors" WHERE cedula=$1)`,
			`DELETE FROM "Visits" WHERE visitor_cedula=$1`,
			`DELETE FROM "Visitors" WHERE cedula=$1`,
		} {
			if _, e := a.Pool.Exec(context.Background(), statement, hash); e != nil {
				t.Error(e)
			}
		}
	})
	path := "/api/v1/visitors/" + wrong + "/cedula"
	body := func(cedula, password string) string {
		raw, _ := json.Marshal(map[string]string{"newCedula": cedula, "editPassword": password})
		return string(raw)
	}
	for _, c := range []struct {
		body   string
		status int
	}{
		{body(fixed, "incorrecta"), 403},
		{body("X-123", a.Config.EditPassword), 400},
		{body(wrong, a.Config.EditPassword), 400},
		{body(other, a.Config.EditPassword), 409},
	} {
		if s, r := request(t, h, "PATCH", path, c.body, token); s != c.status {
			t.Fatal("expected", c.status, "got", s, r)
		}
	}
	s, r := request(t, h, "PATCH", path, body("e98989506", a.Config.EditPassword), token)
	if s != 200 || data(t, r).(map[string]any)["cedula"] != fixed {
		t.Fatal("change", s, r)
	}
	if s, _ = request(t, h, "GET", "/api/v1/visitors/"+wrong, "", token); s != 404 {
		t.Fatal("old cédula still resolves", s)
	}
	_, r = request(t, h, "GET", "/api/v1/visitors/"+fixed+"?history=true", "", token)
	if history := data(t, r).(map[string]any)["history"].([]any); len(history) != 1 {
		t.Fatal("visits did not follow the new cédula", history)
	}
	// Five of eight digits are enough to find the corrected visitor and their visit.
	_, r = request(t, h, "GET", "/api/v1/visitors?search=89506", "", token)
	found := false
	for _, v := range data(t, r).(map[string]any)["visitors"].([]any) {
		found = found || v.(map[string]any)["cedula"] == fixed
	}
	if !found {
		t.Fatal("partial cédula search missed the visitor", r)
	}
	_, r = request(t, h, "GET", "/api/v1/visits?search=89506", "", token)
	found = false
	for _, v := range data(t, r).(map[string]any)["visits"].([]any) {
		found = found || v.(map[string]any)["visitorCedula"] == fixed
	}
	if !found {
		t.Fatal("partial cédula search missed the visit", r)
	}
	_, r = request(t, h, "GET", "/api/v1/visitors/"+fixed+"/edit-history", "", token)
	found = false
	for _, entry := range data(t, r).([]any) {
		e := entry.(map[string]any)
		found = found || e["field"] == "cedula" && e["oldValue"] == wrong && e["newValue"] == fixed
	}
	if !found {
		t.Fatal("cédula change missing from edit history", r)
	}
}
