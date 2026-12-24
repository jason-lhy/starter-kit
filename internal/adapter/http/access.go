package httpadapter

import (
	"net/http"
	"time"

	"app/internal/domain"
)

const (
	tabPersonHeader    = "X-App-Person"
	spaceIDInPath      = "spaceId"
	sessionCookieName  = "app_session"
	securePrefix       = "__Host-"
	signInCookieName   = "app_sign_in"
	signInCookieMaxAge = 10 * time.Minute
)

type caller struct {
	person domain.Person
}

func (s *Server) answer(route route) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		caller, err := s.admit(w, r, route.access)
		if err == nil {
			err = route.handle(w, r, caller)
		}
		if err != nil {
			writeError(w, route.pattern, err)
		}
	}
}

func (s *Server) admit(w http.ResponseWriter, r *http.Request, needed access) (caller, error) {
	if needed == Public {
		return caller{}, nil
	}
	caller, err := s.recognizeCaller(w, r)
	if err != nil {
		return caller, err
	}
	spaceID := r.PathValue(spaceIDInPath)
	switch needed {
	case SignedIn:
		return caller, nil
	case WorkspaceAdmin:
		if !caller.person.IsActiveAdmin() {
			return caller, domain.Refuse(domain.ErrForbidden, "Only an admin can do this.")
		}
		return caller, nil
	case SpaceReader:
		return caller, s.deps.App.Spaces.Check(r.Context(), caller.person.ID, spaceID, domain.ReadSpace)
	case SpaceEditor:
		return caller, s.deps.App.Spaces.Check(r.Context(), caller.person.ID, spaceID, domain.EditSpace)
	case SpaceLead:
		return caller, s.deps.App.Spaces.Check(r.Context(), caller.person.ID, spaceID, domain.ManageSpace)
	default:
		return caller, domain.ErrForbidden
	}
}

func (s *Server) recognizeCaller(w http.ResponseWriter, r *http.Request) (caller, error) {
	token := s.readCookie(r, sessionCookieName)
	visitor, err := s.deps.App.SignIn.Recognize(r.Context(), token)
	if err != nil {
		return caller{}, err
	}
	if tabPersonID := r.Header.Get(tabPersonHeader); tabPersonID != "" && tabPersonID != visitor.Person.ID {
		return caller{}, errAccountChanged
	}
	lifetime, err := s.deps.App.SignIn.KeepSignedIn(r.Context(), visitor)
	if err != nil {
		return caller{}, err
	}
	if lifetime > visitor.Lifetime {
		s.setCookie(w, sessionCookieName, token, lifetime)
	}
	return caller{person: visitor.Person}, nil
}

func (s *Server) cookieName(name string) string {
	if s.usesHTTPS() {
		return securePrefix + name
	}
	return name
}

func (s *Server) readCookie(r *http.Request, name string) string {
	cookie, err := r.Cookie(s.cookieName(name))
	if err != nil {
		return ""
	}
	return cookie.Value
}

func (s *Server) setCookie(w http.ResponseWriter, name, value string, lifetime time.Duration) {
	maxAge := int(lifetime.Seconds())
	if maxAge <= 0 {
		maxAge = -1
	}
	http.SetCookie(w, &http.Cookie{
		Name:     s.cookieName(name),
		Value:    value,
		Path:     "/",
		MaxAge:   maxAge,
		HttpOnly: true,
		Secure:   s.usesHTTPS(),
		SameSite: http.SameSiteLaxMode,
	})
}

func (s *Server) deleteCookie(w http.ResponseWriter, name string) {
	s.setCookie(w, name, "", 0)
}
