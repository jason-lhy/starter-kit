package httpadapter_test

import (
	"net/http"
	"sync"
	"testing"

	"app/internal/apptest"
	"app/internal/domain"
)

func (c peopleChange) apply(actor *apptest.Browser, personID string) apptest.Answer {
	return actor.Do(http.MethodPatch, "/api/people/"+personID, c)
}

type peopleChange map[string]any

func TestSuspendedPersonLosesAccessAtOnceAndGetsItBack(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	member := world.Join(owner, "ana@example.com")
	peopleChange{"suspended": true}.apply(owner, member.Me.ID).Expect(http.StatusOK)
	member.Get("/api/spaces").Expect(http.StatusUnauthorized)
	if landedOn := world.NewBrowser().TrySignIn("ana@example.com", "/"); landedOn != "/?sign_in_error=suspended" {
		t.Errorf("landed on %s", landedOn)
	}
	owner.Post("/api/invitations", map[string]string{"email": "ana@example.com", "role": "admin"}).ExpectError(http.StatusConflict, "already_exists")

	peopleChange{"suspended": false}.apply(owner, member.Me.ID).Expect(http.StatusOK)
	member.SignIn("ana@example.com")
}

func TestLastAdminCannotLeave(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	peopleChange{"role": "member"}.apply(owner, owner.Me.ID).ExpectError(http.StatusBadRequest, "invalid_input")
	peopleChange{"suspended": true}.apply(owner, owner.Me.ID).ExpectError(http.StatusBadRequest, "invalid_input")
	owner.Get("/api/invitations").Expect(http.StatusOK)
}

func TestTwoAdminsWhoRemoveEachOtherLeaveOne(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	other := world.Join(owner, "ana@example.com")
	peopleChange{"role": "admin"}.apply(owner, other.Me.ID).Expect(http.StatusOK)
	var removals sync.WaitGroup
	removals.Go(func() { peopleChange{"role": "member"}.apply(owner, other.Me.ID) })
	removals.Go(func() { peopleChange{"role": "member"}.apply(other, owner.Me.ID) })
	removals.Wait()
	var people []domain.Person
	owner.Get("/api/people").Expect(http.StatusOK).Into(&people)
	admins := 0
	for _, person := range people {
		if person.Role == domain.WorkspaceAdmin {
			admins++
		}
	}
	if admins != 1 {
		t.Errorf("%d admins are left", admins)
	}
}

func TestInvitationsOfAFormerAdminNoLongerWork(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	former := world.Join(owner, "ana@example.com")
	peopleChange{"role": "admin"}.apply(owner, former.Me.ID).Expect(http.StatusOK)
	former.Post("/api/invitations", map[string]string{"email": "friend@example.com", "role": "admin"}).Expect(http.StatusCreated)
	peopleChange{"role": "member"}.apply(owner, former.Me.ID).Expect(http.StatusOK)
	if landedOn := world.NewBrowser().TrySignIn("friend@example.com", "/"); landedOn != "/?sign_in_error=invitation_required" {
		t.Errorf("landed on %s", landedOn)
	}
}

func TestInvitationIsRenewedNotDoubled(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	owner.Post("/api/invitations", map[string]string{"email": "ana@example.com", "role": "member"}).Expect(http.StatusCreated)
	owner.Post("/api/invitations", map[string]string{"email": "ANA@example.com", "role": "admin"}).Expect(http.StatusCreated)
	var invitations []domain.Invitation
	owner.Get("/api/invitations").Expect(http.StatusOK).Into(&invitations)
	if len(invitations) != 1 || invitations[0].Role != domain.WorkspaceAdmin {
		t.Errorf("invitations: %+v", invitations)
	}
}

func TestWithdrawnInvitationNoLongerWorks(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	var invitation domain.Invitation
	owner.Post("/api/invitations", map[string]string{"email": "ana@example.com", "role": "member"}).Expect(http.StatusCreated).Into(&invitation)
	owner.Do(http.MethodDelete, "/api/invitations/"+invitation.ID, nil).Expect(http.StatusNoContent)
	owner.Do(http.MethodDelete, "/api/invitations/"+invitation.ID, nil).Expect(http.StatusNotFound)
	if landedOn := world.NewBrowser().TrySignIn("ana@example.com", "/"); landedOn != "/?sign_in_error=invitation_required" {
		t.Errorf("landed on %s", landedOn)
	}
}

func TestInvitationNeedsOneRealAddressAndRole(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	for _, wrong := range []map[string]string{
		{"email": "ana", "role": "member"},
		{"email": "Ana <ana@example.com>", "role": "member"},
		{"email": "ana@example.com, ben@example.com", "role": "member"},
		{"email": "ana@example.com", "role": "owner"},
		{"email": "\u212aim@example.com", "role": "member"},
	} {
		owner.Post("/api/invitations", wrong).ExpectError(http.StatusBadRequest, "invalid_input")
	}
}
