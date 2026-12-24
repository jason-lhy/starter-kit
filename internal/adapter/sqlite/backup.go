package sqlite

import (
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"slices"
	"time"

	"github.com/jmoiron/sqlx"
)

const (
	backupNamePattern = "app-*.db"
	backupTimeLayout  = "20060102T150405.000Z"
)

var ErrDataFolderNotEmpty = errors.New("there is a database in this folder already: restore into an empty folder")

func (s *Store) Backup(ctx context.Context, backupDir string, now time.Time) (path string, err error) {
	if err := os.MkdirAll(backupDir, 0o700); err != nil {
		return "", fmt.Errorf("create backup folder: %w", err)
	}
	path = filepath.Join(backupDir, "app-"+now.UTC().Format(backupTimeLayout)+".db")
	unfinished := path + ".unfinished"
	defer func() {
		if err != nil {
			err = errors.Join(err, removeIfExists(unfinished))
		}
	}()
	if _, err := s.db.ExecContext(ctx, `VACUUM INTO ?`, unfinished); err != nil {
		return "", fmt.Errorf("copy database: %w", err)
	}
	if err := checkDatabase(ctx, unfinished); err != nil {
		return "", err
	}
	if err := os.Rename(unfinished, path); err != nil {
		return "", fmt.Errorf("finish backup: %w", err)
	}
	return path, nil
}

func DeleteOldBackups(backupDir string, keep int) error {
	backups, err := filepath.Glob(filepath.Join(backupDir, backupNamePattern))
	if err != nil {
		return fmt.Errorf("list backups: %w", err)
	}
	slices.Sort(backups)
	for len(backups) > keep {
		if err := os.Remove(backups[0]); err != nil {
			return fmt.Errorf("delete old backup: %w", err)
		}
		backups = backups[1:]
	}
	return nil
}

func Restore(ctx context.Context, backupFile, dataDir string) error {
	if err := checkDatabase(ctx, backupFile); err != nil {
		return err
	}
	if err := os.MkdirAll(dataDir, 0o700); err != nil {
		return fmt.Errorf("create data folder: %w", err)
	}
	if err := copyToNewFile(backupFile, filepath.Join(dataDir, databaseName)); err != nil {
		return err
	}
	store, err := Open(ctx, dataDir)
	if err != nil {
		return err
	}
	return store.Close()
}

func checkDatabase(ctx context.Context, path string) (err error) {
	if _, err := os.Stat(path); err != nil {
		return fmt.Errorf("find backup: %w", err)
	}
	db, err := openDatabase(path)
	if err != nil {
		return err
	}
	defer func() { err = errors.Join(err, db.Close()) }()
	if err := requireIntact(ctx, db); err != nil {
		return err
	}
	migrator, err := newMigrator(db)
	if err != nil {
		return err
	}
	return refuseNewerDatabase(ctx, migrator)
}

func requireIntact(ctx context.Context, db *sqlx.DB) error {
	var answer string
	if err := db.GetContext(ctx, &answer, `PRAGMA integrity_check`); err != nil {
		return fmt.Errorf("check backup: %w", err)
	}
	if answer != "ok" {
		return fmt.Errorf("backup is damaged: %s", answer)
	}
	var people int
	if err := db.GetContext(ctx, &people, `SELECT COUNT(*) FROM people`); err != nil {
		return fmt.Errorf("this file is not a backup of this app: %w", err)
	}
	return nil
}

func copyToNewFile(from, to string) (err error) {
	source, err := os.Open(from)
	if err != nil {
		return fmt.Errorf("open backup: %w", err)
	}
	defer func() { err = errors.Join(err, source.Close()) }()
	target, err := os.OpenFile(to, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o600)
	if errors.Is(err, os.ErrExist) {
		return ErrDataFolderNotEmpty
	}
	if err != nil {
		return fmt.Errorf("create database: %w", err)
	}
	defer func() { err = errors.Join(err, target.Close()) }()
	if _, err := io.Copy(target, source); err != nil {
		return fmt.Errorf("copy backup: %w", err)
	}
	return target.Sync()
}

func removeIfExists(path string) error {
	if err := os.Remove(path); err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	return nil
}
