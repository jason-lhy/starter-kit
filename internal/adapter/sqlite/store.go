package sqlite

import (
	"context"
	"database/sql"
	"embed"
	"errors"
	"fmt"
	"io/fs"
	"net/url"
	"os"
	"path/filepath"
	"time"

	"github.com/jmoiron/sqlx"
	"github.com/pressly/goose/v3"
	_ "modernc.org/sqlite"

	"app/internal/domain"
)

const (
	databaseName       = "app.db"
	upgradeLockName    = "upgrade.lock"
	upgradeLockTimeout = 30 * time.Second
)

var ErrDatabaseIsNewer = errors.New("this database was written by a newer version of the app: start that version, or restore an older backup into an empty folder")

//go:embed migrations/*.sql
var migrationFiles embed.FS

type Store struct {
	db      *sqlx.DB
	dataDir string
}

func Open(ctx context.Context, dataDir string) (*Store, error) {
	if err := os.MkdirAll(dataDir, 0o700); err != nil {
		return nil, fmt.Errorf("create data folder: %w", err)
	}
	db, err := openDatabase(filepath.Join(dataDir, databaseName))
	if err != nil {
		return nil, err
	}
	store := &Store{db: db, dataDir: dataDir}
	if err := store.migrate(ctx); err != nil {
		return nil, errors.Join(err, store.Close())
	}
	return store, nil
}

func openDatabase(path string) (*sqlx.DB, error) {
	absolute, err := filepath.Abs(path)
	if err != nil {
		return nil, fmt.Errorf("find database: %w", err)
	}
	address := url.URL{Scheme: "file", Path: absolute, RawQuery: url.Values{
		"_pragma": {"journal_mode(WAL)", "synchronous(FULL)", "busy_timeout(5000)", "foreign_keys(ON)"},
		"_txlock": {"immediate"},
	}.Encode()}
	db, err := sqlx.Open("sqlite", address.String())
	if err != nil {
		return nil, fmt.Errorf("open database: %w", err)
	}
	db.SetMaxOpenConns(1)
	return db, nil
}

func (s *Store) Close() error {
	return s.db.Close()
}

func newMigrator(db *sqlx.DB) (*goose.Provider, error) {
	files, err := fs.Sub(migrationFiles, "migrations")
	if err != nil {
		return nil, fmt.Errorf("find migrations: %w", err)
	}
	migrator, err := goose.NewProvider(goose.DialectSQLite3, db.DB, files)
	if err != nil {
		return nil, fmt.Errorf("prepare migrations: %w", err)
	}
	return migrator, nil
}

func (s *Store) migrate(ctx context.Context) error {
	unlock, err := lockFile(ctx, filepath.Join(s.dataDir, upgradeLockName), upgradeLockTimeout)
	if err != nil {
		return fmt.Errorf("wait for another upgrade: %w", err)
	}
	defer unlock()
	migrator, err := newMigrator(s.db)
	if err != nil {
		return err
	}
	if err := refuseNewerDatabase(ctx, migrator); err != nil {
		return err
	}
	if _, err := migrator.Up(ctx); err != nil {
		return fmt.Errorf("upgrade database: %w", err)
	}
	return nil
}

func refuseNewerDatabase(ctx context.Context, migrator *goose.Provider) error {
	current, newest, err := migrator.GetVersions(ctx)
	if err != nil {
		return fmt.Errorf("read database version: %w", err)
	}
	if current > newest {
		return ErrDatabaseIsNewer
	}
	return nil
}

func (s *Store) CheckReadable(ctx context.Context) error {
	var tables int
	return s.db.GetContext(ctx, &tables, `SELECT COUNT(*) FROM sqlite_schema`)
}

type transaction struct {
	tx *sqlx.Tx
}

var _ domain.Store = (*Store)(nil)

func (s *Store) Read(ctx context.Context, look func(domain.Reader) error) error {
	return s.inTransaction(ctx, &sql.TxOptions{ReadOnly: true}, func(t transaction) error { return look(t) })
}

func (s *Store) Write(ctx context.Context, change func(domain.Writer) error) error {
	return s.inTransaction(ctx, nil, func(t transaction) error { return change(t) })
}

func (s *Store) inTransaction(ctx context.Context, options *sql.TxOptions, run func(transaction) error) (err error) {
	tx, err := s.db.BeginTxx(ctx, options)
	if err != nil {
		return fmt.Errorf("begin transaction: %w", err)
	}
	defer func() {
		if rollbackErr := tx.Rollback(); !errors.Is(rollbackErr, sql.ErrTxDone) {
			err = errors.Join(err, rollbackErr)
		}
	}()
	if err := run(transaction{tx}); err != nil {
		return err
	}
	if err := tx.Commit(); err != nil {
		return fmt.Errorf("commit: %w", err)
	}
	return nil
}
