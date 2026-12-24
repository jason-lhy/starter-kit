package httpadapter

import (
	"net/http"

	"app/internal/application"
	"app/internal/domain"
)

func (s *Server) listSpaces(w http.ResponseWriter, r *http.Request, caller caller) error {
	spaces, err := s.deps.App.Spaces.List(r.Context(), caller.person.ID)
	if err != nil {
		return err
	}
	return writeJSON(w, http.StatusOK, spaces)
}

func (s *Server) createSpace(w http.ResponseWriter, r *http.Request, caller caller) error {
	wanted, err := readJSON[application.NewSpace](w, r)
	if err != nil {
		return err
	}
	space, err := s.deps.App.Spaces.Create(r.Context(), caller.person.ID, wanted)
	if err != nil {
		return err
	}
	return writeJSON(w, http.StatusCreated, space)
}

func (s *Server) changeSpace(w http.ResponseWriter, r *http.Request, caller caller) error {
	change, err := readJSON[application.SpaceChange](w, r)
	if err != nil {
		return err
	}
	change.SpaceID = r.PathValue(spaceIDInPath)
	space, err := s.deps.App.Spaces.Change(r.Context(), caller.person.ID, change)
	if err != nil {
		return err
	}
	return writeJSON(w, http.StatusOK, space)
}

func (s *Server) listSpaceMembers(w http.ResponseWriter, r *http.Request, caller caller) error {
	members, err := s.deps.App.Spaces.ListMembers(r.Context(), caller.person.ID, r.PathValue(spaceIDInPath))
	if err != nil {
		return err
	}
	return writeJSON(w, http.StatusOK, members)
}

type spaceMemberBody struct {
	Role domain.SpaceRole `json:"role"`
}

func (s *Server) saveSpaceMember(w http.ResponseWriter, r *http.Request, caller caller) error {
	body, err := readJSON[spaceMemberBody](w, r)
	if err != nil {
		return err
	}
	err = s.deps.App.Spaces.SaveMember(r.Context(), caller.person.ID, domain.SpaceMember{
		SpaceID:  r.PathValue(spaceIDInPath),
		PersonID: r.PathValue("personId"),
		Role:     body.Role,
	})
	if err != nil {
		return err
	}
	return writeNothing(w)
}

func (s *Server) removeSpaceMember(w http.ResponseWriter, r *http.Request, caller caller) error {
	err := s.deps.App.Spaces.RemoveMember(r.Context(), caller.person.ID, r.PathValue(spaceIDInPath), r.PathValue("personId"))
	if err != nil {
		return err
	}
	return writeNothing(w)
}
