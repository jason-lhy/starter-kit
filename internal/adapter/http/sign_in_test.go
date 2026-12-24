package httpadapter_test

import (
	"net/http"
	"sync"
	"testing"
	"time"

	"app/internal/apptest"
	"app/internal/domain"
)

func TestInvitedPersonSignsInAndLandsOnThePageTheyWanted(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	if owner.Me.Role != domain.WorkspaceAdmin || owner.Me.Email != apptest.OwnerEmail {
		t.Fatalf("first person is %+v", owner.Me)
	}
	owner.Post("/api/invitations", map[string]string{"email": "Ana@Example.com", "role": "member"}).Expect(http.StatusCreated)
	if landedOn := world.NewBrowser().TrySignIn("ana@example.com", "/people"); landedOn != "/people" {
		t.Errorf("landed on %s", landedOn)
	}
}

func TestSignInNeverLeadsToAnotherSite(t *testing.T) {
	world := apptest.NewWorld(t)
	for _, target := range []string{"https://evil.example", "//evil.example", "/\\evil.example", "/a\tb", ""} {
		if landedOn := world.NewBrowser().TrySignIn(apptest.OwnerEmail, target); landedOn != "/" {
			t.Errorf("%q leads to %s", target, landedOn)
		}
	}
}

func TestUninvitedPersonStaysOutsideAndLeavesNoTrace(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	stranger := world.NewBrowser()
	if landedOn := stranger.TrySignIn("stranger@example.com", "/"); landedOn != "/?sign_in_error=invitation_required" {
		t.Errorf("landed on %s", landedOn)
	}
	stranger.Get("/api/me").ExpectError(http.StatusUnauthorized, "not_signed_in")
	var people []domain.Person
	owner.Get("/api/people").Expect(http.StatusOK).Into(&people)
	if len(people) != 1 {
		t.Errorf("people: %+v", people)
	}
}

func TestInvitationEndsAfterSevenDays(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	owner.Post("/api/invitations", map[string]string{"email": "late@example.com", "role": "member"}).Expect(http.StatusCreated)
	world.Wait(7 * 24 * time.Hour)
	if landedOn := world.NewBrowser().TrySignIn("late@example.com", "/"); landedOn != "/?sign_in_error=invitation_required" {
		t.Errorf("landed on %s", landedOn)
	}
}

func TestInvitationLetsInOneAccountOnce(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	owner.Post("/api/invitations", map[string]string{"email": "twin@example.com", "role": "member"}).Expect(http.StatusCreated)
	identities := []string{"account-1", "account-2", "account-3"}
	var attempts sync.WaitGroup
	joined := make(chan string, len(identities))
	for _, signInID := range identities {
		attempts.Go(func() {
			if world.SignInAs(domain.Identity{SignInID: signInID, Email: "twin@example.com", EmailVerified: true}) == nil {
				joined <- signInID
			}
		})
	}
	attempts.Wait()
	if len(joined) != 1 {
		t.Errorf("%d accounts joined with one invitation", len(joined))
	}
}

func TestAccountWithAnUnverifiedEmailIsRefused(t *testing.T) {
	world := apptest.NewWorld(t)
	for name, identity := range map[string]domain.Identity{
		"not verified":  {SignInID: "account", Email: apptest.OwnerEmail},
		"no lasting ID": {Email: apptest.OwnerEmail, EmailVerified: true},
	} {
		if err := world.SignInAs(identity); err == nil {
			t.Errorf("%s: signed in", name)
		}
	}
}

func TestSignInMustEndInTheBrowserThatStartedIt(t *testing.T) {
	world := apptest.NewWorld(t)
	form := world.NewBrowser().StartSignIn("/")
	form.Set("email", apptest.OwnerEmail)
	form.Set("name", "Attacker")
	victim := world.NewBrowser()
	callback := victim.SubmitForm("/auth/local", form).Expect(http.StatusSeeOther).Location()
	if landedOn := victim.Get(callback).Expect(http.StatusSeeOther).Location(); landedOn != "/?sign_in_error=expired" {
		t.Errorf("landed on %s", landedOn)
	}
	victim.Get("/api/me").Expect(http.StatusUnauthorized)
}

func TestSessionEndsAfterADayWithoutAVisit(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	world.Wait(24 * time.Hour)
	owner.Get("/api/me").Expect(http.StatusUnauthorized)
}

func TestSessionOfADailyVisitorLastsSevenDays(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	for range 9 {
		world.Wait(18 * time.Hour)
		owner.Get("/api/me").Expect(http.StatusOK)
	}
	world.Wait(6 * time.Hour)
	owner.Get("/api/me").Expect(http.StatusUnauthorized)
}

func TestSigningOutEndsTheSessionOnTheServer(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	request := owner.NewRequest(http.MethodGet, "/api/me", nil)
	for _, cookie := range owner.Cookies() {
		request.AddCookie(cookie)
	}
	owner.Post("/api/sign-out", nil).Expect(http.StatusNoContent)
	world.NewBrowser().Send(request).Expect(http.StatusUnauthorized)
}

func TestSigningOutEverywhereEndsEveryBrowserOfThatPersonOnly(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	otherBrowser := world.NewBrowser().SignIn(apptest.OwnerEmail)
	member := world.Join(owner, "ana@example.com")
	owner.Post("/api/sign-out-everywhere", nil).Expect(http.StatusNoContent)
	otherBrowser.Get("/api/me").Expect(http.StatusUnauthorized)
	member.Get("/api/me").Expect(http.StatusOK)
}

func TestTabOfAnotherPersonCannotSave(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	member := world.Join(owner, "ana@example.com")
	request := owner.NewRequest(http.MethodPost, "/api/sign-out-everywhere", nil)
	request.Header.Set("X-App-Person", member.Me.ID)
	owner.Send(request).ExpectError(http.StatusConflict, "account_changed")
	owner.Get("/api/me").Expect(http.StatusOK)
}

func TestServerFaultIsNotASignOut(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	if err := world.Store.Close(); err != nil {
		t.Fatal(err)
	}
	owner.Get("/api/me").ExpectError(http.StatusInternalServerError, "unexpected")
	owner.Get("/api/health").Expect(http.StatusInternalServerError)
}
