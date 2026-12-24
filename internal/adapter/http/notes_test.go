package httpadapter_test

import (
	"net/http"
	"strings"
	"sync"
	"testing"

	"app/internal/apptest"
	"app/internal/domain"
)

const generalNotes = "/api/spaces/space_general/notes"

func createNote(browser *apptest.Browser, path, title string) domain.Note {
	var note domain.Note
	browser.Post(path, map[string]string{"title": title, "text": "first text"}).Expect(http.StatusCreated).Into(&note)
	return note
}

func TestNoteShowsWhoChangedItLast(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	member := world.Join(owner, "ana@example.com")
	note := createNote(owner, generalNotes, "Opening hours")
	member.Do(http.MethodPatch, generalNotes+"/"+note.ID, map[string]any{"version": 1, "text": "9 to 5"}).Expect(http.StatusOK)

	var notes []domain.Note
	owner.Get(generalNotes).Expect(http.StatusOK).Into(&notes)
	if len(notes) != 1 {
		t.Fatalf("notes: %+v", notes)
	}
	got := notes[0]
	if got.Title != "Opening hours" || got.Text != "9 to 5" || got.ChangedByName != "ana" || got.Version != 2 {
		t.Errorf("note is %+v", got)
	}
}

func TestSecondOfTwoNoteChangesIsRefused(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	note := createNote(owner, generalNotes, "Price list")
	answers := make(chan int, 2)
	var changes sync.WaitGroup
	for _, text := range []string{"10 euro", "12 euro"} {
		changes.Go(func() {
			answers <- owner.Do(http.MethodPatch, generalNotes+"/"+note.ID, map[string]any{"version": 1, "text": text}).Status
		})
	}
	changes.Wait()
	if first, second := <-answers, <-answers; first+second != http.StatusOK+http.StatusConflict {
		t.Errorf("answers %d and %d", first, second)
	}
}

func TestNoteIsReachedOnlyThroughItsOwnSpace(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	outsider := world.Join(owner, "out@example.com")
	spaceID := world.SpaceWith(owner, "private", nil)
	secret := createNote(owner, "/api/spaces/"+spaceID+"/notes", "Salaries")
	viaOpenSpace := generalNotes + "/" + secret.ID
	outsider.Do(http.MethodPatch, viaOpenSpace, map[string]any{"version": 1, "title": "Mine"}).ExpectError(http.StatusNotFound, "not_found")
	outsider.Do(http.MethodDelete, viaOpenSpace, nil).ExpectError(http.StatusNotFound, "not_found")
}

func TestDeletedNoteIsGone(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	note := createNote(owner, generalNotes, "Old")
	owner.Do(http.MethodDelete, generalNotes+"/"+note.ID, nil).Expect(http.StatusNoContent)
	var notes []domain.Note
	owner.Get(generalNotes).Expect(http.StatusOK).Into(&notes)
	if len(notes) != 0 {
		t.Errorf("notes: %+v", notes)
	}
}

func TestNoteNeedsATitleOfReasonableLength(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	owner.Post(generalNotes, map[string]string{"title": " "}).ExpectError(http.StatusBadRequest, "invalid_input")
	owner.Post(generalNotes, map[string]string{"title": strings.Repeat("ä", 201)}).ExpectError(http.StatusBadRequest, "invalid_input")
	owner.Post(generalNotes, map[string]string{"title": strings.Repeat("ä", 200)}).Expect(http.StatusCreated)
}
