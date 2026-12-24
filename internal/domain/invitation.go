package domain

import "time"

const InvitationLifetime = 7 * 24 * time.Hour

// Invitation lets one account with this email address join once.
// InvitedByID is empty for the first admin, who is invited on the server itself.
type Invitation struct {
	ID          string        `json:"id"`
	Email       string        `json:"email"`
	Role        WorkspaceRole `json:"role"`
	InvitedByID string        `json:"invitedById"`
	CreatedAt   time.Time     `json:"createdAt"`
	ExpiresAt   time.Time     `json:"expiresAt"`
}

func (i Invitation) IsExpired(now time.Time) bool {
	return !now.Before(i.ExpiresAt)
}

type InvitationReader interface {
	FindInvitationByEmail(email string) (Invitation, error)
	ListInvitations() ([]Invitation, error)
}

type InvitationWriter interface {
	SaveInvitation(invitation Invitation) error
	DeleteInvitation(invitationID string) error
	DeleteInvitationsToEmail(email string) error
	DeleteInvitationsFrom(personID string) error
	DeleteInvitationsToFirstAdmin() error
}
