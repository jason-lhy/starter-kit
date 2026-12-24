package httpadapter

import (
	"crypto/subtle"
	"errors"
	"net/http"
	"net/url"

	"app/internal/domain"
	"app/internal/logging"
)

var signInErrorCodes = []struct {
	reason error
	code   string
}{
	{domain.ErrSignInExpired, "expired"},
	{domain.ErrInvitationRequired, "invitation_required"},
	{domain.ErrPersonSuspended, "suspended"},
	{domain.ErrEmailNotVerified, "email_not_verified"},
	{domain.ErrProviderUnavailable, "provider_unavailable"},
}

func (s *Server) startSignIn(w http.ResponseWriter, r *http.Request, _ caller) error {
	start, err := s.deps.App.SignIn.Start(r.Context(), r.URL.Query().Get("to"))
	if err != nil {
		return err
	}
	s.setCookie(w, signInCookieName, start.State, signInCookieMaxAge)
	http.Redirect(w, r, start.ProviderURL, http.StatusSeeOther)
	return nil
}

func (s *Server) finishSignIn(w http.ResponseWriter, r *http.Request, _ caller) error {
	query := r.URL.Query()
	state := query.Get("state")
	startedHere := subtle.ConstantTimeCompare([]byte(s.readCookie(r, signInCookieName)), []byte(state)) == 1
	if state == "" || !startedHere {
		sendToSignInPage(w, r, domain.ErrSignInExpired)
		return nil
	}
	s.deleteCookie(w, signInCookieName)
	if query.Get("code") == "" {
		sendToSignInPage(w, r, domain.ErrSignInRefused)
		return nil
	}
	signedIn, err := s.deps.App.SignIn.Finish(r.Context(), state, query.Get("code"))
	if err != nil {
		sendToSignInPage(w, r, err)
		return nil
	}
	s.setCookie(w, sessionCookieName, signedIn.Token, signedIn.Lifetime)
	http.Redirect(w, r, signedIn.RedirectTo, http.StatusSeeOther)
	return nil
}

func sendToSignInPage(w http.ResponseWriter, r *http.Request, err error) {
	logging.Failure("sign-in failed", err)
	http.Redirect(w, r, "/?"+url.Values{"sign_in_error": {signInErrorCode(err)}}.Encode(), http.StatusSeeOther)
}

func signInErrorCode(err error) string {
	for _, known := range signInErrorCodes {
		if errors.Is(err, known.reason) {
			return known.code
		}
	}
	return "failed"
}

func (s *Server) signOut(w http.ResponseWriter, r *http.Request, _ caller) error {
	if token := s.readCookie(r, sessionCookieName); token != "" {
		if err := s.deps.App.SignIn.SignOut(r.Context(), token); err != nil {
			return err
		}
	}
	s.deleteCookie(w, sessionCookieName)
	return writeNothing(w)
}

func (s *Server) signOutEverywhere(w http.ResponseWriter, r *http.Request, caller caller) error {
	if err := s.deps.App.SignIn.SignOutEverywhere(r.Context(), caller.person.ID); err != nil {
		return err
	}
	s.deleteCookie(w, sessionCookieName)
	return writeNothing(w)
}

func (s *Server) showMe(w http.ResponseWriter, _ *http.Request, caller caller) error {
	return writeJSON(w, http.StatusOK, caller.person)
}
