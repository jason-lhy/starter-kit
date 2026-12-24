package domain

import (
	"net/mail"
	"strings"
	"time"
)

type WorkspaceRole string

const (
	WorkspaceAdmin  WorkspaceRole = "admin"
	WorkspaceMember WorkspaceRole = "member"
)

const maxEmailBytes = 254

func (r WorkspaceRole) IsValid() bool {
	return r == WorkspaceAdmin || r == WorkspaceMember
}

// Person is somebody who has signed in at least once.
// SignInID is the lasting ID that the sign-in provider gives an account; an email address can change.
type Person struct {
	ID         string        `json:"id"`
	SignInID   string        `json:"-"`
	Email      string        `json:"email"`
	Name       string        `json:"name"`
	Role       WorkspaceRole `json:"role"`
	Suspended  bool          `json:"suspended"`
	CreatedAt  time.Time     `json:"createdAt"`
	LastSeenAt time.Time     `json:"lastSeenAt"`
}

// IsActive tells whether the person may use the app at all.
func (p Person) IsActive() bool {
	return p.ID != "" && !p.Suspended
}

// IsActiveAdmin is the only way to ask for the rights of a workspace admin.
func (p Person) IsActiveAdmin() bool {
	return p.IsActive() && p.Role == WorkspaceAdmin
}

// NormalizeEmail returns the address in lower case, or false if it is not one plain address.
// Only printable ASCII passes, because other letters can turn into ASCII ones in lower case.
func NormalizeEmail(raw string) (email string, ok bool) {
	trimmed := strings.TrimSpace(raw)
	for _, letter := range trimmed {
		if letter <= ' ' || letter > '~' {
			return "", false
		}
	}
	parsed, err := mail.ParseAddress(trimmed)
	if err != nil || parsed.Address != trimmed || len(trimmed) > maxEmailBytes {
		return "", false
	}
	return strings.ToLower(trimmed), true
}

type PeopleReader interface {
	FindPerson(personID string) (Person, error)
	FindPersonByEmail(email string) (Person, error)
	FindPersonBySignInID(signInID string) (Person, error)
	ListPeople() ([]Person, error)
}

type PeopleWriter interface {
	InsertPerson(person Person) error
	UpdatePerson(person Person) error
}
