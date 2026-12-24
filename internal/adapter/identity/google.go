package identity

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"errors"
	"fmt"
	"net/http"
	"time"

	"github.com/coreos/go-oidc/v3/oidc"
	"golang.org/x/oauth2"

	"app/internal/domain"
)

const (
	GoogleIssuer    = "https://accounts.google.com"
	providerTimeout = 10 * time.Second
)

type GoogleConfig struct {
	ClientID     string
	ClientSecret string
	CallbackURL  string
	Issuer       string
}

type Google struct {
	verifier *oidc.IDTokenVerifier
	oauth    oauth2.Config
	client   *http.Client
}

func NewGoogle(ctx context.Context, config GoogleConfig) (*Google, error) {
	client := &http.Client{Timeout: providerTimeout}
	provider, err := oidc.NewProvider(oidc.ClientContext(ctx, client), config.Issuer)
	if err != nil {
		return nil, fmt.Errorf("reach the sign-in provider: %w", err)
	}
	endpoint := provider.Endpoint()
	endpoint.AuthStyle = oauth2.AuthStyleInParams
	return &Google{
		verifier: provider.Verifier(&oidc.Config{ClientID: config.ClientID}),
		oauth: oauth2.Config{
			ClientID:     config.ClientID,
			ClientSecret: config.ClientSecret,
			RedirectURL:  config.CallbackURL,
			Endpoint:     endpoint,
			Scopes:       []string{oidc.ScopeOpenID, "email", "profile"},
		},
		client: client,
	}, nil
}

func (g *Google) SignInURL(attempt domain.SignInAttempt) string {
	return g.oauth.AuthCodeURL(attempt.State,
		oauth2.S256ChallengeOption(attempt.CodeVerifier),
		oidc.Nonce(attempt.Nonce),
		oauth2.SetAuthURLParam("prompt", "select_account"),
	)
}

func (g *Google) Identify(ctx context.Context, code string, attempt domain.SignInAttempt) (domain.Identity, error) {
	ctx = oidc.ClientContext(ctx, g.client)
	token, err := g.oauth.Exchange(ctx, code, oauth2.VerifierOption(attempt.CodeVerifier))
	if err != nil {
		return domain.Identity{}, describeExchangeFailure(err)
	}
	rawIDToken, ok := token.Extra("id_token").(string)
	if !ok {
		return domain.Identity{}, fmt.Errorf("%w: no ID token", domain.ErrSignInRefused)
	}
	idToken, err := g.verifier.Verify(ctx, rawIDToken)
	if err != nil {
		return domain.Identity{}, fmt.Errorf("%w: %w", domain.ErrSignInRefused, err)
	}
	if idToken.Nonce != attempt.Nonce {
		return domain.Identity{}, fmt.Errorf("%w: ID token of another sign-in", domain.ErrSignInRefused)
	}
	var claims struct {
		Email         string `json:"email"`
		EmailVerified bool   `json:"email_verified"`
		Name          string `json:"name"`
	}
	if err := idToken.Claims(&claims); err != nil {
		return domain.Identity{}, fmt.Errorf("%w: %w", domain.ErrSignInRefused, err)
	}
	return domain.Identity{
		SignInID:      idToken.Subject,
		Email:         claims.Email,
		EmailVerified: claims.EmailVerified,
		Name:          claims.Name,
	}, nil
}

func describeExchangeFailure(err error) error {
	var refused *oauth2.RetrieveError
	if errors.As(err, &refused) && refused.Response.StatusCode < http.StatusInternalServerError {
		return fmt.Errorf("%w: %s", domain.ErrSignInRefused, refused.ErrorCode)
	}
	return fmt.Errorf("%w: %w", domain.ErrProviderUnavailable, err)
}

func codeChallengeOf(verifier string) string {
	sum := sha256.Sum256([]byte(verifier))
	return base64.RawURLEncoding.EncodeToString(sum[:])
}
