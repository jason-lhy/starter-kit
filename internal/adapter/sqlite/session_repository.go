package sqlite

import (
	"time"

	"app/internal/domain"
)

type sessionRow struct {
	ID        string `db:"id"`
	PersonID  string `db:"person_id"`
	ExpiresAt int64  `db:"expires_at"`
	CreatedAt int64  `db:"created_at"`
}

type signInAttemptRow struct {
	State        string `db:"state"`
	CodeVerifier string `db:"code_verifier"`
	Nonce        string `db:"nonce"`
	RedirectTo   string `db:"redirect_to"`
	ExpiresAt    int64  `db:"expires_at"`
}

func (t transaction) FindSession(sessionID string) (domain.Session, error) {
	var row sessionRow
	err := t.findOne(&row, `SELECT id, person_id, expires_at, created_at FROM sessions WHERE id = ?`, sessionID)
	return domain.Session{
		ID:        row.ID,
		PersonID:  row.PersonID,
		ExpiresAt: fromMillis(row.ExpiresAt),
		CreatedAt: fromMillis(row.CreatedAt),
	}, err
}

func (t transaction) InsertSession(session domain.Session) error {
	return t.change(`INSERT INTO sessions (id, person_id, expires_at, created_at) VALUES (?, ?, ?, ?)`,
		session.ID, session.PersonID, toMillis(session.ExpiresAt), toMillis(session.CreatedAt))
}

func (t transaction) ExtendSession(sessionID string, expiresAt time.Time) error {
	return t.changeOne(`UPDATE sessions SET expires_at = ? WHERE id = ?`, toMillis(expiresAt), sessionID)
}

func (t transaction) DeleteSession(sessionID string) error {
	return t.change(`DELETE FROM sessions WHERE id = ?`, sessionID)
}

func (t transaction) DeleteSessionsOfPerson(personID string) error {
	return t.change(`DELETE FROM sessions WHERE person_id = ?`, personID)
}

func (t transaction) DeleteExpiredSessions(now time.Time) error {
	return t.change(`DELETE FROM sessions WHERE expires_at <= ?`, toMillis(now))
}

func (t transaction) InsertSignInAttempt(attempt domain.SignInAttempt) error {
	return t.change(`
INSERT INTO sign_in_attempts (state, code_verifier, nonce, redirect_to, expires_at) VALUES (?, ?, ?, ?, ?)`,
		attempt.State, attempt.CodeVerifier, attempt.Nonce, attempt.RedirectTo, toMillis(attempt.ExpiresAt))
}

func (t transaction) TakeSignInAttempt(state string) (domain.SignInAttempt, error) {
	var row signInAttemptRow
	err := t.findOne(&row, `
DELETE FROM sign_in_attempts WHERE state = ?
RETURNING state, code_verifier, nonce, redirect_to, expires_at`, state)
	return domain.SignInAttempt{
		State:        row.State,
		CodeVerifier: row.CodeVerifier,
		Nonce:        row.Nonce,
		RedirectTo:   row.RedirectTo,
		ExpiresAt:    fromMillis(row.ExpiresAt),
	}, err
}

func (t transaction) DeleteExpiredSignInAttempts(now time.Time) error {
	return t.change(`DELETE FROM sign_in_attempts WHERE expires_at <= ?`, toMillis(now))
}
