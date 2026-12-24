package httpadapter

import (
	"context"
	"io/fs"
	"net/http"
	"strings"

	"app/internal/adapter/identity"
	"app/internal/application"
	"app/internal/domain"
)

type Dependencies struct {
	App           *application.App
	LocalSignIn   *identity.Local
	WebFiles      fs.FS
	Version       string
	BaseURL       string
	CheckDatabase func(context.Context) error
}

type Server struct {
	deps Dependencies
}

func NewHandler(deps Dependencies) http.Handler {
	server := &Server{deps: deps}
	mux := http.NewServeMux()
	for _, route := range server.routes() {
		mux.HandleFunc(route.pattern, server.answer(route))
	}
	crossOrigin := http.NewCrossOriginProtection()
	crossOrigin.SetDenyHandler(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		writeError(w, "cross-origin", domain.ErrForbidden)
	}))
	return withSecurityHeaders(crossOrigin.Handler(mux))
}

func (s *Server) usesHTTPS() bool {
	return strings.HasPrefix(s.deps.BaseURL, "https://")
}
