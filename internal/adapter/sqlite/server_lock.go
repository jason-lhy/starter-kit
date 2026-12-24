package sqlite

import (
	"context"
	"path/filepath"
	"time"
)

const (
	serverLockName     = "server.lock"
	serverLockPatience = 15 * time.Second
)

func (s *Store) LockForServer(ctx context.Context) (unlock func(), err error) {
	return lockFile(ctx, filepath.Join(s.dataDir, serverLockName), serverLockPatience)
}
