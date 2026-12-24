package main

import (
	"context"
	"errors"
	"net/http"
	"path/filepath"
	"testing"
	"time"

	"app/internal/adapter/sqlite"
)

func localConfig(t *testing.T) config {
	t.Helper()
	return config{address: "127.0.0.1:0", baseURL: "http://127.0.0.1:8080", dataDir: t.TempDir(), backupDir: t.TempDir(), usesLocalSignIn: true}
}

func startServer(t *testing.T, config config) (address string, stop func() error) {
	t.Helper()
	ctx, cancel := context.WithCancel(t.Context())
	started := make(chan string, 1)
	finished := make(chan error, 1)
	go func() { finished <- runServer(ctx, config, func(address string) { started <- address }) }()
	select {
	case address = <-started:
	case err := <-finished:
		t.Fatalf("server ended: %v", err)
	}
	return address, func() error {
		cancel()
		return <-finished
	}
}

func TestServerAnswersBacksUpAndStopsCleanly(t *testing.T) {
	config := localConfig(t)
	address, stop := startServer(t, config)
	response, err := http.Get("http://" + address + "/api/health")
	if err != nil {
		t.Fatal(err)
	}
	if err := response.Body.Close(); err != nil {
		t.Fatal(err)
	}
	if response.StatusCode != http.StatusOK {
		t.Errorf("health status %d", response.StatusCode)
	}
	waitForBackup(t, config.backupDir)
	if err := stop(); err != nil {
		t.Errorf("stop: %v", err)
	}
}

func waitForBackup(t *testing.T, backupDir string) {
	t.Helper()
	patience := time.After(10 * time.Second)
	for {
		backups, err := filepath.Glob(filepath.Join(backupDir, "app-*.db"))
		if err != nil {
			t.Fatal(err)
		}
		if len(backups) == 1 {
			return
		}
		select {
		case <-patience:
			t.Fatal("no backup was written")
		case <-time.After(10 * time.Millisecond):
		}
	}
}

func TestSecondServerOnTheSameDataIsRefused(t *testing.T) {
	config := localConfig(t)
	_, stop := startServer(t, config)
	ctx, cancel := context.WithTimeout(t.Context(), time.Second)
	defer cancel()
	if err := runServer(ctx, config, nil); !errors.Is(err, sqlite.ErrInUse) {
		t.Errorf("second server: %v", err)
	}
	if err := stop(); err != nil {
		t.Error(err)
	}
}
