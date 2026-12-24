package httpadapter

import (
	"slices"

	"app/internal/adapter/identity"
)

type DeclaredRoute struct {
	Pattern string
	Access  access
}

func DeclaredRoutes() []DeclaredRoute {
	server := &Server{deps: Dependencies{LocalSignIn: identity.NewLocal()}}
	return slices.Collect(func(yield func(DeclaredRoute) bool) {
		for _, route := range server.routes() {
			if !yield(DeclaredRoute{route.pattern, route.access}) {
				return
			}
		}
	})
}
