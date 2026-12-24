package httpadapter_test

import (
	"net/http"
	"os"
	"slices"
	"strings"
	"testing"

	httpadapter "app/internal/adapter/http"
	"app/internal/apptest"
	"app/internal/domain"
)

type cast struct {
	world       *apptest.World
	callers     map[string]*apptest.Browser
	pathReplace *strings.Replacer
}

func newCast(t *testing.T) cast {
	t.Helper()
	world := apptest.NewWorld(t)
	owner := world.Owner()
	callers := map[string]*apptest.Browser{"nobody": world.NewBrowser(), "admin": owner}
	for _, name := range []string{"outsider", "viewer", "editor", "lead", "suspended"} {
		callers[name] = world.Join(owner, name+"@example.com")
	}
	spaceID := world.SpaceWith(owner, "private", map[*apptest.Browser]string{
		callers["viewer"]: "viewer", callers["editor"]: "editor", callers["lead"]: "lead", callers["suspended"]: "lead",
	})
	var note domain.Note
	owner.Post("/api/spaces/"+spaceID+"/notes", map[string]string{"title": "Menu", "text": ""}).Expect(http.StatusCreated).Into(&note)
	var invitation domain.Invitation
	owner.Post("/api/invitations", map[string]string{"email": "new@example.com", "role": "member"}).Expect(http.StatusCreated).Into(&invitation)
	owner.Do(http.MethodPatch, "/api/people/"+callers["suspended"].Me.ID, map[string]bool{"suspended": true}).Expect(http.StatusOK)
	return cast{world: world, callers: callers, pathReplace: strings.NewReplacer(
		"{spaceId}", spaceID,
		"{noteId}", note.ID,
		"{invitationId}", invitation.ID,
		"{personId}", callers["viewer"].Me.ID,
	)}
}

func (c cast) statusFor(name string, route httpadapter.DeclaredRoute) int {
	method, path, _ := strings.Cut(route.Pattern, " ")
	return c.callers[name].Do(method, c.pathReplace.Replace(path), map[string]string{}).Status
}

func TestEveryRouteLetsInExactlyThePeopleItDeclares(t *testing.T) {
	everybodySignedIn := []string{"outsider", "viewer", "editor", "lead", "admin"}
	letIn := map[any][]string{
		httpadapter.SignedIn:       everybodySignedIn,
		httpadapter.SpaceReader:    {"viewer", "editor", "lead", "admin"},
		httpadapter.SpaceEditor:    {"editor", "lead", "admin"},
		httpadapter.SpaceLead:      {"lead", "admin"},
		httpadapter.WorkspaceAdmin: {"admin"},
	}
	for _, route := range httpadapter.DeclaredRoutes() {
		if route.Access == httpadapter.Public {
			continue
		}
		t.Run(route.Pattern, func(t *testing.T) {
			t.Parallel()
			refused := newCast(t)
			for name := range refused.callers {
				if slices.Contains(letIn[route.Access], name) {
					continue
				}
				status := refused.statusFor(name, route)
				if want := refusalStatus(name, route.Access == httpadapter.WorkspaceAdmin); status != want {
					t.Errorf("%s gets %d, want %d", name, status, want)
				}
			}
			for _, name := range letIn[route.Access] {
				status := newCast(t).statusFor(name, route)
				if status == http.StatusUnauthorized || status == http.StatusForbidden || status == http.StatusNotFound || status >= 500 {
					t.Errorf("%s is refused with %d", name, status)
				}
			}
		})
	}
}

func refusalStatus(name string, onlyAdmins bool) int {
	switch {
	case name == "nobody" || name == "suspended":
		return http.StatusUnauthorized
	case name == "outsider" && !onlyAdmins:
		return http.StatusNotFound
	default:
		return http.StatusForbidden
	}
}

func TestOnlyApprovedRoutesArePublic(t *testing.T) {
	approved, err := os.ReadFile("../../../rules/public-routes.txt")
	if err != nil {
		t.Fatal(err)
	}
	var public []string
	for _, route := range httpadapter.DeclaredRoutes() {
		if route.Access == httpadapter.Public {
			public = append(public, route.Pattern)
		}
	}
	slices.Sort(public)
	if got := strings.Join(public, "\n") + "\n"; got != string(approved) {
		t.Errorf("public routes:\n%s\nThe owner approved only:\n%s", got, approved)
	}
}
