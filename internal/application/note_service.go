package application

import (
	"context"

	"app/internal/domain"
)

type NoteService struct {
	deps Dependencies
}

func (s *NoteService) List(ctx context.Context, actorID, spaceID string) ([]domain.Note, error) {
	var notes []domain.Note
	err := s.deps.Store.Read(ctx, func(reader domain.Reader) error {
		space, err := requireSpace(reader, actorID, spaceID, domain.ReadSpace)
		if err != nil {
			return err
		}
		notes, err = reader.ListNotes(domain.ScopeOfSpaces(space.ID))
		return err
	})
	return notes, err
}

type NewNote struct {
	SpaceID string `json:"-"`
	Title   string `json:"title"`
	Text    string `json:"text"`
}

func (s *NoteService) Create(ctx context.Context, actorID string, wanted NewNote) (domain.Note, error) {
	title, err := domain.ParseNoteTitle(wanted.Title)
	if err != nil {
		return domain.Note{}, err
	}
	text, err := domain.ParseNoteText(wanted.Text)
	if err != nil {
		return domain.Note{}, err
	}
	now := s.deps.Now()
	note := domain.Note{
		ID:          newID("note"),
		SpaceID:     wanted.SpaceID,
		Title:       title,
		Text:        text,
		Version:     1,
		ChangedByID: actorID,
		CreatedAt:   now,
		ChangedAt:   now,
	}
	err = s.deps.Store.Write(ctx, func(tx domain.Writer) error {
		space, err := requireSpace(tx, actorID, note.SpaceID, domain.EditSpace)
		if err != nil {
			return err
		}
		if err := tx.InsertNote(note); err != nil {
			return err
		}
		note, err = tx.FindNote(domain.ScopeOfSpaces(space.ID), note.ID)
		return err
	})
	if err != nil {
		return domain.Note{}, err
	}
	return note, nil
}

type NoteChange struct {
	SpaceID string  `json:"-"`
	NoteID  string  `json:"-"`
	Version int     `json:"version"`
	Title   *string `json:"title"`
	Text    *string `json:"text"`
}

func (s *NoteService) Change(ctx context.Context, actorID string, change NoteChange) (domain.Note, error) {
	var note domain.Note
	err := s.deps.Store.Write(ctx, func(tx domain.Writer) error {
		space, err := requireSpace(tx, actorID, change.SpaceID, domain.EditSpace)
		if err != nil {
			return err
		}
		scope := domain.ScopeOfSpaces(space.ID)
		note, err = tx.FindNote(scope, change.NoteID)
		if err != nil {
			return err
		}
		if note.Version != change.Version {
			return domain.Refuse(domain.ErrChangedMeanwhile, note.ChangedByName+" changed this note while you were writing. Your text is still here. Compare it, then save again.")
		}
		if err := change.applyTo(&note); err != nil {
			return err
		}
		note.Version++
		note.ChangedByID = actorID
		note.ChangedAt = s.deps.Now()
		if err := tx.UpdateNote(note); err != nil {
			return err
		}
		note, err = tx.FindNote(scope, note.ID)
		return err
	})
	if err != nil {
		return domain.Note{}, err
	}
	return note, nil
}

func (c NoteChange) applyTo(note *domain.Note) error {
	var err error
	if c.Title != nil {
		if note.Title, err = domain.ParseNoteTitle(*c.Title); err != nil {
			return err
		}
	}
	if c.Text != nil {
		if note.Text, err = domain.ParseNoteText(*c.Text); err != nil {
			return err
		}
	}
	return nil
}

func (s *NoteService) Delete(ctx context.Context, actorID, spaceID, noteID string) error {
	err := s.deps.Store.Write(ctx, func(tx domain.Writer) error {
		space, err := requireSpace(tx, actorID, spaceID, domain.EditSpace)
		if err != nil {
			return err
		}
		note, err := tx.FindNote(domain.ScopeOfSpaces(space.ID), noteID)
		if err != nil {
			return err
		}
		return tx.DeleteNote(note.ID)
	})
	if err != nil {
		return err
	}
	return nil
}
