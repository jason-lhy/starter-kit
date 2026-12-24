package main

import (
	"context"
	"errors"
	"fmt"
	"os"
	"time"

	"app/internal/adapter/sqlite"
	"app/internal/logging"
)

const (
	backupPause = 24 * time.Hour
	keptBackups = 14
)

func startDailyBackups(ctx context.Context, store *sqlite.Store, backupDir string) (done <-chan struct{}) {
	finished := make(chan struct{})
	if backupDir == "" {
		close(finished)
		return finished
	}
	go func() {
		defer close(finished)
		pause := time.NewTicker(backupPause)
		defer pause.Stop()
		for {
			backUpAndTidy(ctx, store, backupDir)
			select {
			case <-ctx.Done():
				return
			case <-pause.C:
			}
		}
	}()
	return finished
}

func backUpAndTidy(ctx context.Context, store *sqlite.Store, backupDir string) {
	path, err := store.Backup(ctx, backupDir, time.Now())
	if err != nil {
		if ctx.Err() == nil {
			logging.Failure("backup failed", err)
		}
		return
	}
	logging.Info("backup written", logging.File(path))
	if err := sqlite.DeleteOldBackups(backupDir, keptBackups); err != nil {
		logging.Failure("old backups not deleted", err)
	}
}

func backUp(ctx context.Context, args []string) (err error) {
	if len(args) != 1 {
		return errors.New("usage: app backup <folder>")
	}
	store, err := sqlite.Open(ctx, dataDirFromEnvironment())
	if err != nil {
		return err
	}
	defer func() { err = errors.Join(err, store.Close()) }()
	path, err := store.Backup(ctx, args[0], time.Now())
	if err != nil {
		return err
	}
	fmt.Println("Backup written and checked:", path)
	return nil
}

func restore(ctx context.Context, args []string) error {
	if len(args) != 1 {
		return errors.New("usage: app restore <backup file>")
	}
	dataDir := dataDirFromEnvironment()
	if err := sqlite.Restore(ctx, args[0], dataDir); err != nil {
		return err
	}
	fmt.Println("Restored into:", dataDir)
	return nil
}

func dataDirFromEnvironment() string {
	return valueOr(os.Getenv("APP_DATA_DIR"), "data")
}
