package httpadapter

import (
	"context"
	"errors"
	"io/fs"
	"net/http"
	"path"
	"strings"
	"time"

	"app/internal/domain"
)

const (
	healthPatience = 2 * time.Second
	pageFile       = "index.html"
)

func (s *Server) showHealth(w http.ResponseWriter, r *http.Request, _ caller) error {
	ctx, cancel := context.WithTimeout(r.Context(), healthPatience)
	defer cancel()
	if err := s.deps.CheckDatabase(ctx); err != nil {
		return err
	}
	return writeJSON(w, http.StatusOK, map[string]string{"status": "ok", "version": s.deps.Version})
}

func (s *Server) refuseUnknownPath(http.ResponseWriter, *http.Request, caller) error {
	return domain.ErrNotFound
}

func (s *Server) serveWebFile(w http.ResponseWriter, r *http.Request, _ caller) error {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		return domain.ErrNotFound
	}
	name := strings.TrimPrefix(path.Clean(r.URL.Path), "/")
	info, err := fs.Stat(s.deps.WebFiles, name)
	switch {
	case name == "" || errors.Is(err, fs.ErrNotExist) || errors.Is(err, fs.ErrInvalid) || (err == nil && info.IsDir()):
		if strings.HasPrefix(name, "assets/") {
			return domain.ErrNotFound
		}
		name = pageFile
	case err != nil:
		return err
	}
	if strings.HasPrefix(name, "assets/") {
		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	} else {
		w.Header().Set("Cache-Control", "no-cache")
	}
	content, err := fs.ReadFile(s.deps.WebFiles, name)
	if err != nil {
		return err
	}
	http.ServeContent(w, r, name, time.Time{}, strings.NewReader(string(content)))
	return nil
}
