package apptest

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"net/url"
	"strings"
	"sync"
	"testing"
	"testing/fstest"
	"time"

	httpadapter "app/internal/adapter/http"
	"app/internal/adapter/identity"
	"app/internal/adapter/sqlite"
	"app/internal/application"
	"app/internal/domain"
)

const OwnerEmail = "owner@example.com"

type World struct {
	t      *testing.T
	server *httptest.Server
	Store  *sqlite.Store
	App    *application.App
	local  *identity.Local

	mu  sync.Mutex
	now time.Time
}

func NewWorld(t *testing.T) *World {
	t.Helper()
	store, err := sqlite.Open(t.Context(), t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	world := &World{t: t, Store: store, now: time.Date(2030, 1, 7, 9, 0, 0, 0, time.UTC)}
	local := identity.NewLocal()
	world.local = local
	world.App = application.New(application.Dependencies{Store: store, Provider: local, Now: world.Now})
	world.server = httptest.NewServer(httpadapter.NewHandler(httpadapter.Dependencies{
		App:           world.App,
		LocalSignIn:   local,
		WebFiles:      fstest.MapFS{"index.html": {Data: []byte("<!doctype html><title>app</title>")}, "assets/app.js": {Data: []byte("start()")}},
		Version:       "test",
		CheckDatabase: store.CheckReadable,
	}))
	t.Cleanup(func() {
		world.server.Close()
		if err := store.Close(); err != nil {
			t.Error(err)
		}
	})
	if _, err := world.App.Invitations.InviteFirstAdmin(t.Context(), OwnerEmail); err != nil {
		t.Fatal(err)
	}
	return world
}

func (w *World) Now() time.Time {
	w.mu.Lock()
	defer w.mu.Unlock()
	return w.now
}

func (w *World) Wait(duration time.Duration) {
	w.mu.Lock()
	defer w.mu.Unlock()
	w.now = w.now.Add(duration)
}

func (w *World) SignInAs(claimed domain.Identity) error {
	start, err := w.App.SignIn.Start(w.t.Context(), "/")
	if err != nil {
		return err
	}
	page, err := url.Parse(start.ProviderURL)
	if err != nil {
		return err
	}
	_, err = w.App.SignIn.Finish(w.t.Context(), start.State, w.local.IssueCode(page.Query().Get("challenge"), claimed))
	return err
}

type Browser struct {
	world  *World
	client *http.Client
	Me     domain.Person
}

func (w *World) NewBrowser() *Browser {
	jar, err := cookiejar.New(nil)
	if err != nil {
		w.t.Fatal(err)
	}
	return &Browser{world: w, client: &http.Client{
		Jar:           jar,
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}}
}

func (w *World) Owner() *Browser {
	w.t.Helper()
	return w.NewBrowser().SignIn(OwnerEmail)
}

func (w *World) Join(owner *Browser, email string) *Browser {
	w.t.Helper()
	owner.Post("/api/invitations", map[string]string{"email": email, "role": "member"}).Expect(http.StatusCreated)
	return w.NewBrowser().SignIn(email)
}

func (w *World) SpaceWith(lead *Browser, visibility string, roles map[*Browser]string) string {
	w.t.Helper()
	var space domain.Space
	lead.Post("/api/spaces", map[string]string{"name": "Kitchen", "visibility": visibility}).Expect(http.StatusCreated).Into(&space)
	for member, role := range roles {
		lead.Do(http.MethodPut, "/api/spaces/"+space.ID+"/members/"+member.Me.ID, map[string]string{"role": role}).Expect(http.StatusNoContent)
	}
	return space.ID
}

func (b *Browser) SignIn(email string) *Browser {
	b.world.t.Helper()
	b.TrySignIn(email, "/")
	b.Get("/api/me").Expect(http.StatusOK).Into(&b.Me)
	return b
}

func (b *Browser) Cookies() []*http.Cookie {
	return b.client.Jar.Cookies(b.NewRequest(http.MethodGet, "/", nil).URL)
}

func (b *Browser) TrySignIn(email, redirectTo string) (landedOn string) {
	b.world.t.Helper()
	form := b.StartSignIn(redirectTo)
	form.Set("email", email)
	form.Set("name", strings.Split(email, "@")[0])
	callback := b.SubmitForm("/auth/local", form).Expect(http.StatusSeeOther).Location()
	return b.Get(callback).Expect(http.StatusSeeOther).Location()
}

func (b *Browser) StartSignIn(redirectTo string) url.Values {
	b.world.t.Helper()
	page, err := url.Parse(b.Get("/auth/sign-in?to=" + url.QueryEscape(redirectTo)).Expect(http.StatusSeeOther).Location())
	if err != nil {
		b.world.t.Fatal(err)
	}
	return page.Query()
}

type Answer struct {
	t      *testing.T
	Status int
	Header http.Header
	Body   []byte
}

func (b *Browser) Get(path string) Answer {
	b.world.t.Helper()
	return b.Do(http.MethodGet, path, nil)
}

func (b *Browser) Post(path string, body any) Answer {
	b.world.t.Helper()
	return b.Do(http.MethodPost, path, body)
}

func (b *Browser) Do(method, path string, body any) Answer {
	b.world.t.Helper()
	encoded, err := json.Marshal(body)
	if err != nil {
		b.world.t.Fatal(err)
	}
	return b.Send(b.NewRequest(method, path, bytes.NewReader(encoded)))
}

func (b *Browser) SubmitForm(path string, form url.Values) Answer {
	b.world.t.Helper()
	request := b.NewRequest(http.MethodPost, path, strings.NewReader(form.Encode()))
	request.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	return b.Send(request)
}

func (b *Browser) NewRequest(method, path string, body io.Reader) *http.Request {
	b.world.t.Helper()
	request, err := http.NewRequestWithContext(b.world.t.Context(), method, b.world.server.URL+path, body)
	if err != nil {
		b.world.t.Fatal(err)
	}
	return request
}

func (b *Browser) Send(request *http.Request) Answer {
	b.world.t.Helper()
	response, err := b.client.Do(request)
	if err != nil {
		b.world.t.Fatal(err)
	}
	body, err := io.ReadAll(response.Body)
	if err != nil {
		b.world.t.Fatal(err)
	}
	if err := response.Body.Close(); err != nil {
		b.world.t.Fatal(err)
	}
	return Answer{t: b.world.t, Status: response.StatusCode, Header: response.Header, Body: body}
}

func (a Answer) Expect(status int) Answer {
	a.t.Helper()
	if a.Status != status {
		a.t.Fatalf("status %d, want %d: %s", a.Status, status, a.Body)
	}
	return a
}

func (a Answer) ExpectError(status int, code string) {
	a.t.Helper()
	a.Expect(status)
	var body struct {
		Code string `json:"code"`
	}
	a.Into(&body)
	if body.Code != code {
		a.t.Fatalf("code %q, want %q", body.Code, code)
	}
}

func (a Answer) Into(value any) {
	a.t.Helper()
	if err := json.Unmarshal(a.Body, value); err != nil {
		a.t.Fatalf("read %s: %v", a.Body, err)
	}
}

func (a Answer) Location() string {
	return a.Header.Get("Location")
}
