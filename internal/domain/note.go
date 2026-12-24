package domain

import (
	"time"
	"unicode/utf8"
)

const (
	maxNoteTitleLetters = 200
	maxNoteTextLetters  = 20_000
)

// Note is a short text that the people of a space share.
// Version goes up with every change, so that nobody overwrites a change they have not seen.
type Note struct {
	ID            string    `json:"id"`
	SpaceID       string    `json:"spaceId"`
	Title         string    `json:"title"`
	Text          string    `json:"text"`
	Version       int       `json:"version"`
	ChangedByID   string    `json:"changedById"`
	ChangedByName string    `json:"changedByName"`
	CreatedAt     time.Time `json:"createdAt"`
	ChangedAt     time.Time `json:"changedAt"`
}

func ParseNoteTitle(raw string) (string, error) {
	return parseTitle(raw, "title", maxNoteTitleLetters)
}

func ParseNoteText(raw string) (string, error) {
	if utf8.RuneCountInString(raw) > maxNoteTextLetters {
		return "", Refuse(ErrInvalidInput, "This text is too long. Split it into two notes.")
	}
	return raw, nil
}

type NoteReader interface {
	FindNote(scope SpaceScope, noteID string) (Note, error)
	ListNotes(scope SpaceScope) ([]Note, error)
}

type NoteWriter interface {
	InsertNote(note Note) error
	UpdateNote(note Note) error
	DeleteNote(noteID string) error
}
