package httpadapter

import (
	"net/http"

	"app/internal/application"
)

func (s *Server) listInvitations(w http.ResponseWriter, r *http.Request, caller caller) error {
	invitations, err := s.deps.App.Invitations.List(r.Context(), caller.person.ID)
	if err != nil {
		return err
	}
	return writeJSON(w, http.StatusOK, invitations)
}

func (s *Server) invite(w http.ResponseWriter, r *http.Request, caller caller) error {
	wanted, err := readJSON[application.NewInvitation](w, r)
	if err != nil {
		return err
	}
	invitation, err := s.deps.App.Invitations.Invite(r.Context(), caller.person.ID, wanted)
	if err != nil {
		return err
	}
	return writeJSON(w, http.StatusCreated, invitation)
}

func (s *Server) withdrawInvitation(w http.ResponseWriter, r *http.Request, caller caller) error {
	if err := s.deps.App.Invitations.Withdraw(r.Context(), caller.person.ID, r.PathValue("invitationId")); err != nil {
		return err
	}
	return writeNothing(w)
}
