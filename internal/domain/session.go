package domain

import (
	"context"
	"time"
)

// Session is a signed-in browser. ID is a hash of the token in the cookie, never the token.
type Session struct {
	ID        string
	PersonID  string
	ExpiresAt time.Time
	CreatedAt time.Time
}

// SignInAttempt is what the server remembers between sending a browser to the provider and its return.
type SignInAttempt struct {
	State        string
	CodeVerifier string
	Nonce        string
	RedirectTo   string
	ExpiresAt    time.Time
}

// Identity is what the sign-in provider vouches for.
type Identity struct {
	SignInID      string
	Email         string
	EmailVerified bool
	Name          string
}

type IdentityProvider interface {
	SignInURL(attempt SignInAttempt) string
	Identify(ctx context.Context, code string, attempt SignInAttempt) (Identity, error)
}

type SessionReader interface {
	FindSession(sessionID string) (Session, error)
}

type SessionWriter interface {
	InsertSession(session Session) error
	ExtendSession(sessionID string, expiresAt time.Time) error
	DeleteSession(sessionID string) error
	DeleteSessionsOfPerson(personID string) error
	DeleteExpiredSessions(now time.Time) error
	InsertSignInAttempt(attempt SignInAttempt) error
	TakeSignInAttempt(state string) (SignInAttempt, error)
	DeleteExpiredSignInAttempts(now time.Time) error
}
