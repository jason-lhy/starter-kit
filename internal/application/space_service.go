package application

import (
	"context"

	"app/internal/domain"
)

type SpaceService struct {
	deps Dependencies
}

type SpaceView struct {
	domain.Space
	CanEdit   bool `json:"canEdit"`
	CanManage bool `json:"canManage"`
}

func (s *SpaceService) List(ctx context.Context, actorID string) ([]SpaceView, error) {
	var views []SpaceView
	err := s.deps.Store.Read(ctx, func(reader domain.Reader) error {
		person, err := findActivePerson(reader, actorID)
		if err != nil {
			return err
		}
		spaces, err := listReadableSpaces(reader, person)
		if err != nil {
			return err
		}
		roles, err := reader.ListSpaceRoles(person.ID)
		if err != nil {
			return err
		}
		views = make([]SpaceView, 0, len(spaces))
		for _, space := range spaces {
			views = append(views, SpaceView{
				Space:     space,
				CanEdit:   domain.MayInSpace(person, space, roles[space.ID], domain.EditSpace),
				CanManage: domain.MayInSpace(person, space, roles[space.ID], domain.ManageSpace),
			})
		}
		return nil
	})
	return views, err
}

func (s *SpaceService) Check(ctx context.Context, actorID, spaceID string, action domain.SpaceAction) error {
	return s.deps.Store.Read(ctx, func(reader domain.Reader) error {
		_, err := requireSpace(reader, actorID, spaceID, action)
		return err
	})
}

type NewSpace struct {
	Name       string            `json:"name"`
	Visibility domain.Visibility `json:"visibility"`
}

func (s *SpaceService) Create(ctx context.Context, actorID string, wanted NewSpace) (domain.Space, error) {
	name, err := domain.ParseSpaceName(wanted.Name)
	if err != nil {
		return domain.Space{}, err
	}
	if !wanted.Visibility.IsValid() {
		return domain.Space{}, domain.Refuse(domain.ErrInvalidInput, "Choose who can see this space.")
	}
	space := domain.Space{ID: newID("space"), Name: name, Visibility: wanted.Visibility, CreatedAt: s.deps.Now()}
	err = s.deps.Store.Write(ctx, func(tx domain.Writer) error {
		if _, err := findActivePerson(tx, actorID); err != nil {
			return err
		}
		if err := tx.InsertSpace(space); err != nil {
			return err
		}
		return tx.SaveSpaceMember(domain.SpaceMember{SpaceID: space.ID, PersonID: actorID, Role: domain.SpaceLead})
	})
	if err != nil {
		return domain.Space{}, err
	}
	return space, nil
}

type SpaceChange struct {
	SpaceID    string             `json:"-"`
	Name       *string            `json:"name"`
	Visibility *domain.Visibility `json:"visibility"`
}

func (s *SpaceService) Change(ctx context.Context, actorID string, change SpaceChange) (domain.Space, error) {
	var space domain.Space
	err := s.deps.Store.Write(ctx, func(tx domain.Writer) error {
		var err error
		space, err = requireSpace(tx, actorID, change.SpaceID, domain.ManageSpace)
		if err != nil {
			return err
		}
		if change.Name != nil {
			if space.Name, err = domain.ParseSpaceName(*change.Name); err != nil {
				return err
			}
		}
		if change.Visibility != nil {
			if !change.Visibility.IsValid() {
				return domain.Refuse(domain.ErrInvalidInput, "Choose who can see this space.")
			}
			space.Visibility = *change.Visibility
		}
		return tx.UpdateSpace(space)
	})
	if err != nil {
		return domain.Space{}, err
	}
	return space, nil
}

func (s *SpaceService) ListMembers(ctx context.Context, actorID, spaceID string) ([]domain.SpaceMember, error) {
	var members []domain.SpaceMember
	err := s.deps.Store.Read(ctx, func(reader domain.Reader) error {
		space, err := requireSpace(reader, actorID, spaceID, domain.ReadSpace)
		if err != nil {
			return err
		}
		members, err = reader.ListSpaceMembers(domain.ScopeOfSpaces(space.ID))
		return err
	})
	return members, err
}

func (s *SpaceService) SaveMember(ctx context.Context, actorID string, member domain.SpaceMember) error {
	if !member.Role.IsValid() {
		return domain.Refuse(domain.ErrInvalidInput, "Choose lead, editor or viewer.")
	}
	return s.changeMembers(ctx, actorID, member.SpaceID, func(tx domain.Writer) error {
		if _, err := tx.FindPerson(member.PersonID); err != nil {
			return err
		}
		return tx.SaveSpaceMember(member)
	})
}

func (s *SpaceService) RemoveMember(ctx context.Context, actorID, spaceID, personID string) error {
	return s.changeMembers(ctx, actorID, spaceID, func(tx domain.Writer) error {
		return tx.DeleteSpaceMember(spaceID, personID)
	})
}

func (s *SpaceService) changeMembers(ctx context.Context, actorID, spaceID string, change func(domain.Writer) error) error {
	err := s.deps.Store.Write(ctx, func(tx domain.Writer) error {
		space, err := requireSpace(tx, actorID, spaceID, domain.ManageSpace)
		if err != nil {
			return err
		}
		if err := change(tx); err != nil {
			return err
		}
		members, err := tx.ListSpaceMembers(domain.ScopeOfSpaces(space.ID))
		if err != nil {
			return err
		}
		if space.Visibility == domain.MembersOnly && !hasLead(members) {
			return domain.Refuse(domain.ErrInvalidInput, "A private space needs a lead. Make somebody else a lead first.")
		}
		return nil
	})
	if err != nil {
		return err
	}
	return nil
}

func hasLead(members []domain.SpaceMember) bool {
	for _, member := range members {
		if member.Role == domain.SpaceLead {
			return true
		}
	}
	return false
}
