package sqlite_test

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"testing"
	"time"

	"app/internal/adapter/sqlite"
	"app/internal/domain"
)

var monday = time.Date(2030, 1, 7, 9, 0, 0, 0, time.UTC)

func open(t *testing.T, dataDir string) *sqlite.Store {
	t.Helper()
	store, err := sqlite.Open(t.Context(), dataDir)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = store.Close() })
	return store
}

func addSpace(t *testing.T, store *sqlite.Store, name string) {
	t.Helper()
	err := store.Write(t.Context(), func(tx domain.Writer) error {
		return tx.InsertSpace(domain.Space{ID: name, Name: name, Visibility: domain.OpenToWorkspace, CreatedAt: monday})
	})
	if err != nil {
		t.Fatal(err)
	}
}

func hasSpace(t *testing.T, store *sqlite.Store, name string) bool {
	t.Helper()
	err := store.Read(t.Context(), func(reader domain.Reader) error {
		_, err := reader.FindSpace(name)
		return err
	})
	if err != nil && !errors.Is(err, domain.ErrNotFound) {
		t.Fatal(err)
	}
	return err == nil
}

func TestBackupBringsBackTheDataOfItsMoment(t *testing.T) {
	store := open(t, t.TempDir())
	addSpace(t, store, "before")
	backup, err := store.Backup(t.Context(), t.TempDir(), monday)
	if err != nil {
		t.Fatal(err)
	}
	addSpace(t, store, "after")

	restoredDir := filepath.Join(t.TempDir(), "new")
	if err := sqlite.Restore(t.Context(), backup, restoredDir); err != nil {
		t.Fatal(err)
	}
	restored := open(t, restoredDir)
	if !hasSpace(t, restored, "before") || hasSpace(t, restored, "after") {
		t.Error("restored data is not the data of the backup")
	}
}

func TestRestoreNeverReplacesExistingData(t *testing.T) {
	source := open(t, t.TempDir())
	backup, err := source.Backup(t.Context(), t.TempDir(), monday)
	if err != nil {
		t.Fatal(err)
	}
	usedDir := t.TempDir()
	used := open(t, usedDir)
	addSpace(t, used, "precious")
	if err := sqlite.Restore(t.Context(), backup, usedDir); !errors.Is(err, sqlite.ErrDataFolderNotEmpty) {
		t.Errorf("restore: %v", err)
	}
	if !hasSpace(t, used, "precious") {
		t.Error("data is gone")
	}
}

func TestDamagedOrForeignFileIsNotRestored(t *testing.T) {
	store := open(t, t.TempDir())
	for index := range 200 {
		addSpace(t, store, "space number "+string(rune('a'+index%26))+time.Duration(index).String())
	}
	backup, err := store.Backup(t.Context(), t.TempDir(), monday)
	if err != nil {
		t.Fatal(err)
	}
	content, err := os.ReadFile(backup)
	if err != nil {
		t.Fatal(err)
	}
	half := len(content) / 2
	for name, damaged := range map[string][]byte{
		"cut off":     content[:half],
		"overwritten": append(append(append([]byte{}, content[:half]...), make([]byte, 8192)...), content[half+8192:]...),
		"other file":  []byte("not a database"),
		"empty":       {},
	} {
		file := filepath.Join(t.TempDir(), "app.db")
		if err := os.WriteFile(file, damaged, 0o600); err != nil {
			t.Fatal(err)
		}
		target := filepath.Join(t.TempDir(), "new")
		if err := sqlite.Restore(t.Context(), file, target); err == nil {
			t.Errorf("%s: restored", name)
		}
		if _, err := os.Stat(filepath.Join(target, "app.db")); !errors.Is(err, os.ErrNotExist) {
			t.Errorf("%s: left a database behind", name)
		}
	}
}

func TestOnlyTheNewestBackupsAreKept(t *testing.T) {
	store := open(t, t.TempDir())
	backupDir := t.TempDir()
	if err := os.WriteFile(filepath.Join(backupDir, "holiday.jpg"), nil, 0o600); err != nil {
		t.Fatal(err)
	}
	var newest string
	for day := range 4 {
		var err error
		if newest, err = store.Backup(t.Context(), backupDir, monday.AddDate(0, 0, day)); err != nil {
			t.Fatal(err)
		}
	}
	if err := sqlite.DeleteOldBackups(backupDir, 2); err != nil {
		t.Fatal(err)
	}
	files, err := os.ReadDir(backupDir)
	if err != nil {
		t.Fatal(err)
	}
	if len(files) != 3 {
		t.Errorf("files left: %v", files)
	}
	if _, err := os.Stat(newest); err != nil {
		t.Error("the newest backup is gone")
	}
}

func TestStoppedBackupLeavesNoHalfFile(t *testing.T) {
	store := open(t, t.TempDir())
	backupDir := t.TempDir()
	stopped, stop := context.WithCancel(t.Context())
	stop()
	if _, err := store.Backup(stopped, backupDir, monday); err == nil {
		t.Fatal("backup went on")
	}
	files, err := os.ReadDir(backupDir)
	if err != nil {
		t.Fatal(err)
	}
	if len(files) != 0 {
		t.Errorf("files left: %v", files)
	}
}
