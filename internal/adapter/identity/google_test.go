package identity_test

import (
	"crypto/rand"
	"crypto/rsa"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/go-jose/go-jose/v4"
	"github.com/go-jose/go-jose/v4/jwt"

	"app/internal/adapter/identity"
	"app/internal/domain"
)

type fakeProvider struct {
	t      *testing.T
	server *httptest.Server
	key    *rsa.PrivateKey
	claims map[string]any
	isDown bool
}

func newFakeProvider(t *testing.T) *fakeProvider {
	t.Helper()
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	provider := &fakeProvider{t: t, key: key}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /.well-known/openid-configuration", func(w http.ResponseWriter, _ *http.Request) {
		address := provider.server.URL
		provider.answer(w, map[string]any{
			"issuer": address, "authorization_endpoint": address + "/authorize", "token_endpoint": address + "/token", "jwks_uri": address + "/keys",
			"id_token_signing_alg_values_supported": []string{"RS256"},
		})
	})
	mux.HandleFunc("GET /keys", func(w http.ResponseWriter, _ *http.Request) {
		provider.answer(w, jose.JSONWebKeySet{Keys: []jose.JSONWebKey{{Key: key.Public(), KeyID: "key", Algorithm: "RS256"}}})
	})
	mux.HandleFunc("POST /token", provider.exchange)
	provider.server = httptest.NewServer(mux)
	t.Cleanup(provider.server.Close)
	provider.claims = map[string]any{
		"iss": provider.server.URL, "aud": "client", "sub": "account-1", "exp": time.Now().Add(time.Hour).Unix(),
		"nonce": "nonce", "email": "ana@example.com", "email_verified": true, "name": "Ana",
	}
	return provider
}

func (p *fakeProvider) exchange(w http.ResponseWriter, r *http.Request) {
	if p.isDown {
		http.Error(w, "down", http.StatusBadGateway)
		return
	}
	if r.PostFormValue("code_verifier") != "verifier" {
		w.WriteHeader(http.StatusBadRequest)
		p.answer(w, map[string]string{"error": "invalid_grant"})
		return
	}
	signer, err := jose.NewSigner(jose.SigningKey{Algorithm: jose.RS256, Key: p.key}, (&jose.SignerOptions{}).WithHeader("kid", "key"))
	if err != nil {
		p.t.Error(err)
		return
	}
	idToken, err := jwt.Signed(signer).Claims(p.claims).Serialize()
	if err != nil {
		p.t.Error(err)
		return
	}
	p.answer(w, map[string]any{"access_token": "access", "token_type": "Bearer", "id_token": idToken})
}

func (p *fakeProvider) answer(w http.ResponseWriter, body any) {
	w.Header().Set("Content-Type", "application/json")
	if err := json.NewEncoder(w).Encode(body); err != nil {
		p.t.Error(err)
	}
}

func (p *fakeProvider) identify(attempt domain.SignInAttempt) (domain.Identity, error) {
	google, err := identity.NewGoogle(p.t.Context(), identity.GoogleConfig{ClientID: "client", ClientSecret: "secret", Issuer: p.server.URL})
	if err != nil {
		p.t.Fatal(err)
	}
	return google.Identify(p.t.Context(), "code", attempt)
}

var ownAttempt = domain.SignInAttempt{CodeVerifier: "verifier", Nonce: "nonce"}

func TestProviderSaysWhoSignedIn(t *testing.T) {
	provider := newFakeProvider(t)
	got, err := provider.identify(ownAttempt)
	if err != nil {
		t.Fatal(err)
	}
	if want := (domain.Identity{SignInID: "account-1", Email: "ana@example.com", EmailVerified: true, Name: "Ana"}); got != want {
		t.Errorf("identity %+v, want %+v", got, want)
	}
}

func TestAnswerThatIsNotForThisSignInIsRefused(t *testing.T) {
	for name, change := range map[string]func(*fakeProvider){
		"for another app":     func(p *fakeProvider) { p.claims["aud"] = "other" },
		"for another sign-in": func(p *fakeProvider) { p.claims["nonce"] = "other" },
		"too old":             func(p *fakeProvider) { p.claims["exp"] = time.Now().Add(-time.Hour).Unix() },
		"signed by a stranger": func(p *fakeProvider) {
			stranger, err := rsa.GenerateKey(rand.Reader, 2048)
			if err != nil {
				t.Fatal(err)
			}
			p.key = stranger
		},
	} {
		t.Run(name, func(t *testing.T) {
			provider := newFakeProvider(t)
			change(provider)
			if _, err := provider.identify(ownAttempt); !errors.Is(err, domain.ErrSignInRefused) {
				t.Errorf("identify: %v", err)
			}
		})
	}
}

func TestStolenCodeIsUselessWithoutTheBrowserThatAskedForIt(t *testing.T) {
	provider := newFakeProvider(t)
	if _, err := provider.identify(domain.SignInAttempt{CodeVerifier: "guess", Nonce: "nonce"}); !errors.Is(err, domain.ErrSignInRefused) {
		t.Errorf("identify: %v", err)
	}
}

func TestProviderThatIsDownIsNotARefusal(t *testing.T) {
	provider := newFakeProvider(t)
	provider.isDown = true
	if _, err := provider.identify(ownAttempt); !errors.Is(err, domain.ErrProviderUnavailable) {
		t.Errorf("identify: %v", err)
	}
}
