package httpadapter

import (
	"net/http"

	"app/internal/application"
)

func (s *Server) listPeople(w http.ResponseWriter, r *http.Request, caller caller) error {
	people, err := s.deps.App.People.List(r.Context(), caller.person.ID)
	if err != nil {
		return err
	}
	return writeJSON(w, http.StatusOK, people)
}

func (s *Server) changePerson(w http.ResponseWriter, r *http.Request, caller caller) error {
	change, err := readJSON[application.PersonChange](w, r)
	if err != nil {
		return err
	}
	change.PersonID = r.PathValue("personId")
	person, err := s.deps.App.People.Change(r.Context(), caller.person.ID, change)
	if err != nil {
		return err
	}
	return writeJSON(w, http.StatusOK, person)
}
