package sqlite_test

import (
	"database/sql"
	"errors"
	"path/filepath"
	"sync"
	"testing"

	"app/internal/adapter/sqlite"
	"app/internal/domain"
)

func TestFailedChangeSavesNothing(t *testing.T) {
	store := open(t, t.TempDir())
	failure := errors.New("second step failed")
	err := store.Write(t.Context(), func(tx domain.Writer) error {
		if err := tx.InsertSpace(domain.Space{ID: "half", Name: "half", Visibility: domain.OpenToWorkspace, CreatedAt: monday}); err != nil {
			return err
		}
		return failure
	})
	if !errors.Is(err, failure) {
		t.Fatalf("write: %v", err)
	}
	if hasSpace(t, store, "half") {
		t.Error("half of the change was saved")
	}
}

func TestScopeWithoutSpacesFindsNothing(t *testing.T) {
	store := open(t, t.TempDir())
	addSpace(t, store, "kitchen")
	person := domain.Person{ID: "ana", SignInID: "ana", Email: "ana@example.com", Name: "Ana", Role: domain.WorkspaceMember, CreatedAt: monday, LastSeenAt: monday}
	member := domain.SpaceMember{SpaceID: "kitchen", PersonID: "ana", Role: domain.SpaceLead}
	err := store.Write(t.Context(), func(tx domain.Writer) error {
		return errors.Join(tx.InsertPerson(person), tx.SaveSpaceMember(member))
	})
	if err != nil {
		t.Fatal(err)
	}
	for _, expected := range []struct {
		scope domain.SpaceScope
		count int
	}{
		{domain.SpaceScope{}, 0},
		{domain.ScopeOfSpaces("space_general"), 0},
		{domain.ScopeOfSpaces("space_general", "kitchen"), 1},
	} {
		err := store.Read(t.Context(), func(reader domain.Reader) error {
			members, err := reader.ListSpaceMembers(expected.scope)
			if len(members) != expected.count {
				t.Errorf("scope %v finds %d members, want %d", expected.scope, len(members), expected.count)
			}
			return err
		})
		if err != nil {
			t.Fatal(err)
		}
	}
}

func TestOldProgramRefusesANewerDatabase(t *testing.T) {
	dataDir := t.TempDir()
	if err := open(t, dataDir).Close(); err != nil {
		t.Fatal(err)
	}
	db, err := sql.Open("sqlite", filepath.Join(dataDir, "app.db"))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := db.ExecContext(t.Context(), `INSERT INTO goose_db_version (version_id, is_applied) VALUES (9999, 1)`); err != nil {
		t.Fatal(err)
	}
	if err := db.Close(); err != nil {
		t.Fatal(err)
	}
	if _, err := sqlite.Open(t.Context(), dataDir); !errors.Is(err, sqlite.ErrDatabaseIsNewer) {
		t.Errorf("open: %v", err)
	}
}

func TestProgramsThatStartTogetherUpgradeOnce(t *testing.T) {
	dataDir := t.TempDir()
	var starts sync.WaitGroup
	for range 4 {
		starts.Go(func() {
			store, err := sqlite.Open(t.Context(), dataDir)
			if err != nil {
				t.Error(err)
				return
			}
			if err := store.Close(); err != nil {
				t.Error(err)
			}
		})
	}
	starts.Wait()
}
