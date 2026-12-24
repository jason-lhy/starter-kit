package httpadapter

import (
	"net/http"

	"app/internal/application"
)

func (s *Server) listNotes(w http.ResponseWriter, r *http.Request, caller caller) error {
	notes, err := s.deps.App.Notes.List(r.Context(), caller.person.ID, r.PathValue(spaceIDInPath))
	if err != nil {
		return err
	}
	return writeJSON(w, http.StatusOK, notes)
}

func (s *Server) createNote(w http.ResponseWriter, r *http.Request, caller caller) error {
	wanted, err := readJSON[application.NewNote](w, r)
	if err != nil {
		return err
	}
	wanted.SpaceID = r.PathValue(spaceIDInPath)
	note, err := s.deps.App.Notes.Create(r.Context(), caller.person.ID, wanted)
	if err != nil {
		return err
	}
	return writeJSON(w, http.StatusCreated, note)
}

func (s *Server) changeNote(w http.ResponseWriter, r *http.Request, caller caller) error {
	change, err := readJSON[application.NoteChange](w, r)
	if err != nil {
		return err
	}
	change.SpaceID = r.PathValue(spaceIDInPath)
	change.NoteID = r.PathValue("noteId")
	note, err := s.deps.App.Notes.Change(r.Context(), caller.person.ID, change)
	if err != nil {
		return err
	}
	return writeJSON(w, http.StatusOK, note)
}

func (s *Server) deleteNote(w http.ResponseWriter, r *http.Request, caller caller) error {
	err := s.deps.App.Notes.Delete(r.Context(), caller.person.ID, r.PathValue(spaceIDInPath), r.PathValue("noteId"))
	if err != nil {
		return err
	}
	return writeNothing(w)
}
