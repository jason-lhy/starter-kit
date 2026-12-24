package application

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"strings"
	"time"

	"app/internal/domain"
)

const (
	sessionIdleLifetime   = 24 * time.Hour
	sessionLongestLife    = 7 * 24 * time.Hour
	signInAttemptLifetime = 10 * time.Minute
)

type SignInService struct {
	deps Dependencies
}

type SignedIn struct {
	Token      string
	Lifetime   time.Duration
	RedirectTo string
}

type SignInStart struct {
	State       string
	ProviderURL string
}

func (s *SignInService) Start(ctx context.Context, redirectTo string) (SignInStart, error) {
	now := s.deps.Now()
	attempt := domain.SignInAttempt{
		State:        rand.Text(),
		CodeVerifier: rand.Text() + rand.Text(),
		Nonce:        rand.Text(),
		RedirectTo:   pathInsideApp(redirectTo),
		ExpiresAt:    now.Add(signInAttemptLifetime),
	}
	err := s.deps.Store.Write(ctx, func(tx domain.Writer) error {
		if err := tx.DeleteExpiredSignInAttempts(now); err != nil {
			return err
		}
		return tx.InsertSignInAttempt(attempt)
	})
	if err != nil {
		return SignInStart{}, err
	}
	return SignInStart{State: attempt.State, ProviderURL: s.deps.Provider.SignInURL(attempt)}, nil
}

func (s *SignInService) Finish(ctx context.Context, state, code string) (SignedIn, error) {
	attempt, err := s.takeAttempt(ctx, state)
	if err != nil {
		return SignedIn{}, err
	}
	identity, err := s.deps.Provider.Identify(ctx, code, attempt)
	if err != nil {
		return SignedIn{}, err
	}
	email, ok := domain.NormalizeEmail(identity.Email)
	if !ok || !identity.EmailVerified || identity.SignInID == "" {
		return SignedIn{}, domain.ErrEmailNotVerified
	}
	identity.Email = email

	token := rand.Text() + rand.Text()
	now := s.deps.Now()
	session := domain.Session{ID: sessionIDOf(token), ExpiresAt: now.Add(sessionIdleLifetime), CreatedAt: now}
	err = s.deps.Store.Write(ctx, func(tx domain.Writer) error {
		if err := tx.DeleteExpiredSessions(now); err != nil {
			return err
		}
		person, err := recordSignIn(tx, identity, now)
		if err != nil {
			return err
		}
		session.PersonID = person.ID
		return tx.InsertSession(session)
	})
	if err != nil {
		return SignedIn{}, err
	}
	return SignedIn{Token: token, Lifetime: sessionIdleLifetime, RedirectTo: attempt.RedirectTo}, nil
}

func (s *SignInService) takeAttempt(ctx context.Context, state string) (domain.SignInAttempt, error) {
	var attempt domain.SignInAttempt
	err := s.deps.Store.Write(ctx, func(tx domain.Writer) error {
		var err error
		attempt, err = tx.TakeSignInAttempt(state)
		return err
	})
	if errors.Is(err, domain.ErrNotFound) {
		return domain.SignInAttempt{}, domain.ErrSignInExpired
	}
	if err != nil {
		return domain.SignInAttempt{}, err
	}
	if !s.deps.Now().Before(attempt.ExpiresAt) {
		return domain.SignInAttempt{}, domain.ErrSignInExpired
	}
	return attempt, nil
}

func recordSignIn(tx domain.Writer, identity domain.Identity, now time.Time) (domain.Person, error) {
	person, err := tx.FindPersonBySignInID(identity.SignInID)
	if errors.Is(err, domain.ErrNotFound) {
		return acceptInvitation(tx, identity, now)
	}
	if err != nil {
		return domain.Person{}, err
	}
	if !person.IsActive() {
		return domain.Person{}, domain.ErrPersonSuspended
	}
	person.Email = identity.Email
	person.Name = nameOf(identity)
	person.LastSeenAt = now
	return person, tx.UpdatePerson(person)
}

func acceptInvitation(tx domain.Writer, identity domain.Identity, now time.Time) (domain.Person, error) {
	sameEmail, err := tx.FindPersonByEmail(identity.Email)
	if err == nil && sameEmail.Suspended {
		return domain.Person{}, domain.ErrPersonSuspended
	}
	if err == nil {
		return domain.Person{}, domain.ErrInvitationRequired
	}
	if !errors.Is(err, domain.ErrNotFound) {
		return domain.Person{}, err
	}
	invitation, err := tx.FindInvitationByEmail(identity.Email)
	if errors.Is(err, domain.ErrNotFound) {
		return domain.Person{}, domain.ErrInvitationRequired
	}
	if err != nil {
		return domain.Person{}, err
	}
	if invitation.IsExpired(now) {
		return domain.Person{}, domain.ErrInvitationRequired
	}
	person := domain.Person{
		ID:         newID("person"),
		SignInID:   identity.SignInID,
		Email:      identity.Email,
		Name:       nameOf(identity),
		Role:       invitation.Role,
		CreatedAt:  now,
		LastSeenAt: now,
	}
	if err := tx.InsertPerson(person); err != nil {
		return domain.Person{}, err
	}
	return person, tx.DeleteInvitation(invitation.ID)
}

func nameOf(identity domain.Identity) string {
	if name := strings.TrimSpace(identity.Name); name != "" {
		return name
	}
	return identity.Email
}

type Visitor struct {
	Person    domain.Person
	SessionID string
	Lifetime  time.Duration
}

func (s *SignInService) Recognize(ctx context.Context, token string) (Visitor, error) {
	if token == "" {
		return Visitor{}, domain.ErrNotSignedIn
	}
	var person domain.Person
	var session domain.Session
	err := s.deps.Store.Read(ctx, func(reader domain.Reader) error {
		var err error
		session, err = reader.FindSession(sessionIDOf(token))
		if errors.Is(err, domain.ErrNotFound) {
			return domain.ErrNotSignedIn
		}
		if err != nil {
			return err
		}
		person, err = findActivePerson(reader, session.PersonID)
		return err
	})
	if err != nil {
		return Visitor{}, err
	}
	now := s.deps.Now()
	longestLife := session.CreatedAt.Add(sessionLongestLife)
	if !now.Before(session.ExpiresAt) || !now.Before(longestLife) {
		return Visitor{}, domain.ErrNotSignedIn
	}
	return Visitor{Person: person, SessionID: session.ID, Lifetime: session.ExpiresAt.Sub(now)}, nil
}

func (s *SignInService) KeepSignedIn(ctx context.Context, visitor Visitor) (lifetime time.Duration, err error) {
	if visitor.Lifetime > sessionIdleLifetime/2 {
		return visitor.Lifetime, nil
	}
	now := s.deps.Now()
	err = s.deps.Store.Write(ctx, func(tx domain.Writer) error {
		session, err := tx.FindSession(visitor.SessionID)
		if err != nil {
			return err
		}
		extended := now.Add(sessionIdleLifetime)
		if longestLife := session.CreatedAt.Add(sessionLongestLife); extended.After(longestLife) {
			extended = longestLife
		}
		lifetime = extended.Sub(now)
		return tx.ExtendSession(session.ID, extended)
	})
	return lifetime, err
}

func (s *SignInService) SignOut(ctx context.Context, token string) error {
	return s.deps.Store.Write(ctx, func(tx domain.Writer) error {
		return tx.DeleteSession(sessionIDOf(token))
	})
}

func (s *SignInService) SignOutEverywhere(ctx context.Context, personID string) error {
	return s.deps.Store.Write(ctx, func(tx domain.Writer) error {
		return tx.DeleteSessionsOfPerson(personID)
	})
}

func sessionIDOf(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

func pathInsideApp(raw string) string {
	isPath := strings.HasPrefix(raw, "/") && !strings.HasPrefix(raw, "//")
	hasOddLetters := strings.ContainsFunc(raw, func(letter rune) bool {
		return letter < ' ' || letter == 0x7f || letter == '\\'
	})
	if !isPath || hasOddLetters {
		return "/"
	}
	return raw
}
