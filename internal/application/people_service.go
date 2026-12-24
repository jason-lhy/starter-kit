package application

import (
	"context"

	"app/internal/domain"
)

type PeopleService struct {
	deps Dependencies
}

func (s *PeopleService) List(ctx context.Context, actorID string) ([]domain.Person, error) {
	var people []domain.Person
	err := s.deps.Store.Read(ctx, func(reader domain.Reader) error {
		if _, err := findActivePerson(reader, actorID); err != nil {
			return err
		}
		var err error
		people, err = reader.ListPeople()
		return err
	})
	return people, err
}

type PersonChange struct {
	PersonID  string                `json:"-"`
	Role      *domain.WorkspaceRole `json:"role"`
	Suspended *bool                 `json:"suspended"`
}

func (s *PeopleService) Change(ctx context.Context, actorID string, change PersonChange) (domain.Person, error) {
	if change.Role != nil && !change.Role.IsValid() {
		return domain.Person{}, domain.Refuse(domain.ErrInvalidInput, "Choose admin or member.")
	}
	var person domain.Person
	err := s.deps.Store.Write(ctx, func(tx domain.Writer) error {
		if err := requireAdmin(tx, actorID); err != nil {
			return err
		}
		before, err := tx.FindPerson(change.PersonID)
		if err != nil {
			return err
		}
		person = before
		if change.Role != nil {
			person.Role = *change.Role
		}
		if change.Suspended != nil {
			person.Suspended = *change.Suspended
		}
		if before.IsActiveAdmin() && !person.IsActiveAdmin() {
			if err := removeAdminRights(tx, before); err != nil {
				return err
			}
		}
		if person.Suspended {
			if err := endAccess(tx, person); err != nil {
				return err
			}
		}
		return tx.UpdatePerson(person)
	})
	if err != nil {
		return domain.Person{}, err
	}
	return person, nil
}

func removeAdminRights(tx domain.Writer, admin domain.Person) error {
	people, err := tx.ListPeople()
	if err != nil {
		return err
	}
	for _, person := range people {
		if person.ID != admin.ID && person.IsActiveAdmin() {
			return tx.DeleteInvitationsFrom(admin.ID)
		}
	}
	return domain.Refuse(domain.ErrInvalidInput, "This is the only admin. Make somebody else an admin first.")
}

func endAccess(tx domain.Writer, person domain.Person) error {
	if err := tx.DeleteInvitationsToEmail(person.Email); err != nil {
		return err
	}
	return tx.DeleteSessionsOfPerson(person.ID)
}
