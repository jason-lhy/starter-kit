package httpadapter

import (
	"net/http"

	"app/internal/adapter/identity"
)

type access int

const (
	Public access = iota + 1
	SignedIn
	SpaceReader
	SpaceEditor
	SpaceLead
	WorkspaceAdmin
)

type handler func(w http.ResponseWriter, r *http.Request, caller caller) error

type route struct {
	pattern string
	access  access
	handle  handler
}

func (s *Server) routes() []route {
	routes := []route{
		{"GET /api/health", Public, s.showHealth},
		{"GET /auth/sign-in", Public, s.startSignIn},
		{"GET /auth/callback", Public, s.finishSignIn},
		{"POST /api/sign-out", Public, s.signOut},
		{"POST /api/sign-out-everywhere", SignedIn, s.signOutEverywhere},
		{"GET /api/me", SignedIn, s.showMe},

		{"GET /api/people", SignedIn, s.listPeople},
		{"PATCH /api/people/{personId}", WorkspaceAdmin, s.changePerson},
		{"GET /api/invitations", WorkspaceAdmin, s.listInvitations},
		{"POST /api/invitations", WorkspaceAdmin, s.invite},
		{"DELETE /api/invitations/{invitationId}", WorkspaceAdmin, s.withdrawInvitation},

		{"GET /api/spaces", SignedIn, s.listSpaces},
		{"POST /api/spaces", SignedIn, s.createSpace},
		{"PATCH /api/spaces/{spaceId}", SpaceLead, s.changeSpace},
		{"GET /api/spaces/{spaceId}/members", SpaceReader, s.listSpaceMembers},
		{"PUT /api/spaces/{spaceId}/members/{personId}", SpaceLead, s.saveSpaceMember},
		{"DELETE /api/spaces/{spaceId}/members/{personId}", SpaceLead, s.removeSpaceMember},

		{"GET /api/spaces/{spaceId}/notes", SpaceReader, s.listNotes},
		{"POST /api/spaces/{spaceId}/notes", SpaceEditor, s.createNote},
		{"PATCH /api/spaces/{spaceId}/notes/{noteId}", SpaceEditor, s.changeNote},
		{"DELETE /api/spaces/{spaceId}/notes/{noteId}", SpaceEditor, s.deleteNote},

		{"/api/", Public, s.refuseUnknownPath},
		{"/", Public, s.serveWebFile},
	}
	if s.deps.LocalSignIn == nil {
		return routes
	}
	return append(routes,
		route{"GET " + identity.LocalSignInPath, Public, s.showLocalSignIn},
		route{"GET " + identity.LocalSignInPath + ".css", Public, s.showLocalSignInStyle},
		route{"POST " + identity.LocalSignInPath, Public, s.submitLocalSignIn},
	)
}
