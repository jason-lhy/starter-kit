package httpadapter_test

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	httpadapter "app/internal/adapter/http"
	"app/internal/adapter/identity"
	"app/internal/application"
	"app/internal/apptest"
)

func TestRequestOfAnotherSiteIsRefused(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	request := owner.NewRequest(http.MethodPost, "/api/sign-out-everywhere", nil)
	request.Header.Set("Sec-Fetch-Site", "cross-site")
	owner.Send(request).Expect(http.StatusForbidden)
	owner.Get("/api/me").Expect(http.StatusOK)
}

func TestPageMayLoadOnlyFromItsOwnServer(t *testing.T) {
	policy := apptest.NewWorld(t).NewBrowser().Get("/").Expect(http.StatusOK).Header.Get("Content-Security-Policy")
	for _, part := range []string{"default-src 'self'", "frame-ancestors 'none'"} {
		if !strings.Contains(policy, part) {
			t.Errorf("policy %q lacks %q", policy, part)
		}
	}
	if strings.Contains(policy, "unsafe") {
		t.Errorf("policy %q allows unsafe code", policy)
	}
}

func TestOversizedOrUnknownInputIsRefused(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	owner.Post("/api/spaces", map[string]string{"visibility": "open", "name": strings.Repeat("a", 1<<20)}).ExpectError(http.StatusRequestEntityTooLarge, "too_large")
	owner.Post("/api/spaces", map[string]string{"visibility": "open", "name": "a", "colour": "red"}).ExpectError(http.StatusBadRequest, "invalid_input")
}

func TestErrorOfTheDatabaseIsNotShown(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	if err := world.Store.Close(); err != nil {
		t.Fatal(err)
	}
	answer := owner.Get("/api/spaces").Expect(http.StatusInternalServerError)
	if strings.Contains(string(answer.Body), "sql") {
		t.Errorf("answer shows an internal error: %s", answer.Body)
	}
}

func TestUnknownPathsOpenTheAppButNeverHideAMissingFile(t *testing.T) {
	browser := apptest.NewWorld(t).NewBrowser()
	for path, status := range map[string]int{
		"/people":         http.StatusOK,
		"/assets/app.js":  http.StatusOK,
		"/assets/old.js":  http.StatusNotFound,
		"/api/typing-err": http.StatusNotFound,
	} {
		browser.Get(path).Expect(status)
	}
	browser.Post("/people", nil).Expect(http.StatusNotFound)
}

func TestCookiesOfAnHTTPSServerAreLockedToIt(t *testing.T) {
	world := apptest.NewWorld(t)
	local := identity.NewLocal()
	handler := httpadapter.NewHandler(httpadapter.Dependencies{
		App:     application.New(application.Dependencies{Store: world.Store, Provider: local, Now: world.Now}),
		BaseURL: "https://app.example.com",
	})
	recorder := httptest.NewRecorder()
	handler.ServeHTTP(recorder, httptest.NewRequestWithContext(t.Context(), http.MethodGet, "/auth/sign-in", nil))
	cookies := recorder.Result().Cookies()
	if len(cookies) != 1 || !strings.HasPrefix(cookies[0].Name, "__Host-") || !cookies[0].Secure || !cookies[0].HttpOnly {
		t.Errorf("cookies: %+v", cookies)
	}
}
