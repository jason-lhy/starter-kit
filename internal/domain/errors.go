package domain

import "errors"

var (
	ErrNotFound            = errors.New("not found")
	ErrForbidden           = errors.New("forbidden")
	ErrNotSignedIn         = errors.New("not signed in")
	ErrInvalidInput        = errors.New("invalid input")
	ErrAlreadyExists       = errors.New("already exists")
	ErrChangedMeanwhile    = errors.New("changed by somebody else meanwhile")
	ErrSignInExpired       = errors.New("sign-in took too long or was started in another browser")
	ErrSignInRefused       = errors.New("sign-in provider refused")
	ErrEmailNotVerified    = errors.New("email address not verified by the sign-in provider")
	ErrInvitationRequired  = errors.New("invitation required")
	ErrPersonSuspended     = errors.New("person is suspended")
	ErrProviderUnavailable = errors.New("sign-in provider unavailable")
	ErrActiveAdminExists   = errors.New("an active admin exists")
)

// Refusal is an error whose Message may be shown to the person who caused it.
// Every other error text stays on the server.
type Refusal struct {
	Reason  error
	Message string
}

func (r *Refusal) Error() string { return r.Reason.Error() + ": " + r.Message }

func (r *Refusal) Unwrap() error { return r.Reason }

// Refuse returns an error with the kind of reason and a message for people.
func Refuse(reason error, message string) error {
	return &Refusal{Reason: reason, Message: message}
}
