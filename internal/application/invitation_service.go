package application

import (
	"context"
	"errors"

	"app/internal/domain"
)

type InvitationService struct {
	deps Dependencies
}

type NewInvitation struct {
	Email string               `json:"email"`
	Role  domain.WorkspaceRole `json:"role"`
}

func (s *InvitationService) List(ctx context.Context, actorID string) ([]domain.Invitation, error) {
	var invitations []domain.Invitation
	err := s.deps.Store.Read(ctx, func(reader domain.Reader) error {
		if err := requireAdmin(reader, actorID); err != nil {
			return err
		}
		var err error
		invitations, err = reader.ListInvitations()
		return err
	})
	return invitations, err
}

func (s *InvitationService) Invite(ctx context.Context, actorID string, wanted NewInvitation) (domain.Invitation, error) {
	invitation, err := s.newInvitation(wanted)
	if err != nil {
		return domain.Invitation{}, err
	}
	invitation.InvitedByID = actorID
	err = s.deps.Store.Write(ctx, func(tx domain.Writer) error {
		if err := requireAdmin(tx, actorID); err != nil {
			return err
		}
		return saveInvitation(tx, invitation)
	})
	if err != nil {
		return domain.Invitation{}, err
	}
	return invitation, nil
}

func (s *InvitationService) InviteFirstAdmin(ctx context.Context, email string) (domain.Invitation, error) {
	invitation, err := s.newInvitation(NewInvitation{Email: email, Role: domain.WorkspaceAdmin})
	if err != nil {
		return domain.Invitation{}, err
	}
	err = s.deps.Store.Write(ctx, func(tx domain.Writer) error {
		people, err := tx.ListPeople()
		if err != nil {
			return err
		}
		for _, person := range people {
			if person.IsActiveAdmin() {
				return domain.ErrActiveAdminExists
			}
		}
		if err := tx.DeleteInvitationsToFirstAdmin(); err != nil {
			return err
		}
		return saveInvitation(tx, invitation)
	})
	return invitation, err
}

func (s *InvitationService) Withdraw(ctx context.Context, actorID, invitationID string) error {
	err := s.deps.Store.Write(ctx, func(tx domain.Writer) error {
		if err := requireAdmin(tx, actorID); err != nil {
			return err
		}
		return tx.DeleteInvitation(invitationID)
	})
	if err != nil {
		return err
	}
	return nil
}

func (s *InvitationService) newInvitation(wanted NewInvitation) (domain.Invitation, error) {
	email, ok := domain.NormalizeEmail(wanted.Email)
	if !ok {
		return domain.Invitation{}, domain.Refuse(domain.ErrInvalidInput, "Enter one valid email address.")
	}
	if !wanted.Role.IsValid() {
		return domain.Invitation{}, domain.Refuse(domain.ErrInvalidInput, "Choose admin or member.")
	}
	now := s.deps.Now()
	return domain.Invitation{
		ID:        newID("invitation"),
		Email:     email,
		Role:      wanted.Role,
		CreatedAt: now,
		ExpiresAt: now.Add(domain.InvitationLifetime),
	}, nil
}

func saveInvitation(tx domain.Writer, invitation domain.Invitation) error {
	person, err := tx.FindPersonByEmail(invitation.Email)
	if errors.Is(err, domain.ErrNotFound) {
		return tx.SaveInvitation(invitation)
	}
	if err != nil {
		return err
	}
	if person.Suspended {
		return domain.Refuse(domain.ErrAlreadyExists, "This person is suspended. Restore their access instead of inviting them.")
	}
	return domain.Refuse(domain.ErrAlreadyExists, "This person has already joined.")
}
