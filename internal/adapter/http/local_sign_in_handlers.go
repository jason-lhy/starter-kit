package httpadapter

import (
	_ "embed"
	"html/template"
	"net/http"
	"net/url"
	"strings"

	"app/internal/domain"
)

//go:embed local_sign_in.html
var localSignInPage string

//go:embed local_sign_in.css
var localSignInStyle string

var localSignInTemplate = template.Must(template.New("local sign-in").Parse(localSignInPage))

func (s *Server) showLocalSignIn(w http.ResponseWriter, r *http.Request, _ caller) error {
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	return localSignInTemplate.Execute(w, map[string]string{
		"State":     r.URL.Query().Get("state"),
		"Challenge": r.URL.Query().Get("challenge"),
	})
}

func (s *Server) showLocalSignInStyle(w http.ResponseWriter, _ *http.Request, _ caller) error {
	w.Header().Set("Content-Type", "text/css; charset=utf-8")
	_, err := w.Write([]byte(localSignInStyle))
	return err
}

func (s *Server) submitLocalSignIn(w http.ResponseWriter, r *http.Request, _ caller) error {
	email := strings.ToLower(strings.TrimSpace(r.PostFormValue("email")))
	code := s.deps.LocalSignIn.IssueCode(r.PostFormValue("challenge"), domain.Identity{
		SignInID:      "local:" + email,
		Email:         email,
		EmailVerified: true,
		Name:          r.PostFormValue("name"),
	})
	callback := url.Values{"state": {r.PostFormValue("state")}, "code": {code}}
	http.Redirect(w, r, "/auth/callback?"+callback.Encode(), http.StatusSeeOther)
	return nil
}
