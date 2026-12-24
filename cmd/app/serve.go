package main

import (
	"context"
	"errors"
	"fmt"
	"net"
	"net/http"
	"os"
	"time"

	httpadapter "app/internal/adapter/http"
	"app/internal/adapter/identity"
	"app/internal/adapter/sqlite"
	"app/internal/application"
	"app/internal/logging"
	"app/web"
)

const (
	stopPatience   = 7 * time.Second
	headerPatience = 10 * time.Second
	readPatience   = time.Minute
	idlePatience   = 2 * time.Minute
)

func serve(ctx context.Context, _ []string) error {
	config, err := readConfig(os.Getenv)
	if err != nil {
		return err
	}
	return runServer(ctx, config, nil)
}

func runServer(ctx context.Context, config config, started func(address string)) (err error) {
	store, err := sqlite.Open(ctx, config.dataDir)
	if err != nil {
		return err
	}
	defer func() { err = errors.Join(err, store.Close()) }()
	unlock, err := store.LockForServer(ctx)
	if err != nil {
		return err
	}
	defer unlock()

	handler, err := newHandler(ctx, config, store)
	if err != nil {
		return err
	}
	server := &http.Server{
		Handler:           handler,
		ReadHeaderTimeout: headerPatience,
		ReadTimeout:       readPatience,
		IdleTimeout:       idlePatience,
	}

	listener, err := new(net.ListenConfig).Listen(ctx, "tcp", config.address)
	if err != nil {
		return fmt.Errorf("listen: %w", err)
	}
	logging.Info("app started", logging.Address(listener.Addr().String()), logging.Version(version))
	if started != nil {
		started(listener.Addr().String())
	}
	backupsDone := startDailyBackups(ctx, store, config.backupDir)
	defer func() { <-backupsDone }()
	return serveUntilStopped(ctx, server, listener)
}

func newHandler(ctx context.Context, config config, store *sqlite.Store) (http.Handler, error) {
	webFiles, err := web.Files()
	if err != nil {
		return nil, fmt.Errorf("open web files: %w", err)
	}
	deps := application.Dependencies{Store: store, Now: time.Now}
	var local *identity.Local
	if config.usesLocalSignIn {
		local = identity.NewLocal()
		deps.Provider = local
	} else {
		google, err := identity.NewGoogle(ctx, identity.GoogleConfig{
			ClientID:     config.googleClientID,
			ClientSecret: config.googleClientSecret,
			CallbackURL:  config.callbackURL(),
			Issuer:       identity.GoogleIssuer,
		})
		if err != nil {
			return nil, err
		}
		deps.Provider = google
	}
	return httpadapter.NewHandler(httpadapter.Dependencies{
		App:           application.New(deps),
		LocalSignIn:   local,
		WebFiles:      webFiles,
		Version:       version,
		BaseURL:       config.baseURL,
		CheckDatabase: store.CheckReadable,
	}), nil
}

func serveUntilStopped(ctx context.Context, server *http.Server, listener net.Listener) error {
	served := make(chan error, 1)
	go func() { served <- server.Serve(listener) }()
	select {
	case err := <-served:
		return err
	case <-ctx.Done():
	}
	logging.Info("app stopping")
	stopCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), stopPatience)
	defer cancel()
	if err := server.Shutdown(stopCtx); err != nil {
		return errors.Join(fmt.Errorf("requests were cut off: %w", err), server.Close())
	}
	return nil
}
