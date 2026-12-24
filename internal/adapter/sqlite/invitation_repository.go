package sqlite

import "app/internal/domain"

type invitationRow struct {
	ID          string `db:"id"`
	Email       string `db:"email"`
	Role        string `db:"role"`
	InvitedByID string `db:"invited_by_id"`
	CreatedAt   int64  `db:"created_at"`
	ExpiresAt   int64  `db:"expires_at"`
}

func (r invitationRow) toInvitation() domain.Invitation {
	return domain.Invitation{
		ID:          r.ID,
		Email:       r.Email,
		Role:        domain.WorkspaceRole(r.Role),
		InvitedByID: r.InvitedByID,
		CreatedAt:   fromMillis(r.CreatedAt),
		ExpiresAt:   fromMillis(r.ExpiresAt),
	}
}

func (t transaction) FindInvitationByEmail(email string) (domain.Invitation, error) {
	var row invitationRow
	err := t.findOne(&row, `
SELECT id, email, role, COALESCE(invited_by_id, '') AS invited_by_id, created_at, expires_at
FROM invitations WHERE email = ?`, email)
	return row.toInvitation(), err
}

func (t transaction) ListInvitations() ([]domain.Invitation, error) {
	var rows []invitationRow
	err := t.tx.Select(&rows, `
SELECT id, email, role, COALESCE(invited_by_id, '') AS invited_by_id, created_at, expires_at
FROM invitations ORDER BY email`)
	return mapRows(rows, invitationRow.toInvitation), err
}

func (t transaction) SaveInvitation(invitation domain.Invitation) error {
	return t.change(`
INSERT INTO invitations (id, email, role, invited_by_id, created_at, expires_at)
VALUES (?, ?, ?, NULLIF(?, ''), ?, ?)
ON CONFLICT (email) DO UPDATE SET
    id = excluded.id,
    role = excluded.role,
    invited_by_id = excluded.invited_by_id,
    created_at = excluded.created_at,
    expires_at = excluded.expires_at`,
		invitation.ID, invitation.Email, invitation.Role, invitation.InvitedByID,
		toMillis(invitation.CreatedAt), toMillis(invitation.ExpiresAt))
}

func (t transaction) DeleteInvitation(invitationID string) error {
	return t.changeOne(`DELETE FROM invitations WHERE id = ?`, invitationID)
}

func (t transaction) DeleteInvitationsToEmail(email string) error {
	return t.change(`DELETE FROM invitations WHERE email = ?`, email)
}

func (t transaction) DeleteInvitationsFrom(personID string) error {
	return t.change(`DELETE FROM invitations WHERE invited_by_id = ?`, personID)
}

func (t transaction) DeleteInvitationsToFirstAdmin() error {
	return t.change(`DELETE FROM invitations WHERE invited_by_id IS NULL`)
}
