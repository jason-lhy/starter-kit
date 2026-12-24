package identity

import (
	"context"
	"crypto/rand"
	"net/url"
	"sync"

	"app/internal/domain"
)

const LocalSignInPath = "/auth/local"

type issuedCode struct {
	challenge string
	identity  domain.Identity
}

type Local struct {
	mu    sync.Mutex
	codes map[string]issuedCode
}

func NewLocal() *Local {
	return &Local{codes: make(map[string]issuedCode)}
}

func (l *Local) SignInURL(attempt domain.SignInAttempt) string {
	return LocalSignInPath + "?" + url.Values{
		"state":     {attempt.State},
		"challenge": {codeChallengeOf(attempt.CodeVerifier)},
	}.Encode()
}

func (l *Local) IssueCode(challenge string, identity domain.Identity) string {
	l.mu.Lock()
	defer l.mu.Unlock()
	code := rand.Text()
	l.codes[code] = issuedCode{challenge: challenge, identity: identity}
	return code
}

func (l *Local) Identify(_ context.Context, code string, attempt domain.SignInAttempt) (domain.Identity, error) {
	l.mu.Lock()
	defer l.mu.Unlock()
	issued, known := l.codes[code]
	delete(l.codes, code)
	if !known || issued.challenge != codeChallengeOf(attempt.CodeVerifier) {
		return domain.Identity{}, domain.ErrSignInRefused
	}
	return issued.identity, nil
}
