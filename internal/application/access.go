package application

import (
	"errors"

	"app/internal/domain"
)

func findActivePerson(reader domain.Reader, personID string) (domain.Person, error) {
	person, err := reader.FindPerson(personID)
	if errors.Is(err, domain.ErrNotFound) {
		return domain.Person{}, domain.ErrNotSignedIn
	}
	if err != nil {
		return domain.Person{}, err
	}
	if !person.IsActive() {
		return domain.Person{}, domain.ErrNotSignedIn
	}
	return person, nil
}

func requireAdmin(reader domain.Reader, personID string) error {
	person, err := findActivePerson(reader, personID)
	if err != nil {
		return err
	}
	if !person.IsActiveAdmin() {
		return domain.Refuse(domain.ErrForbidden, "Only an admin can do this.")
	}
	return nil
}

func requireSpace(reader domain.Reader, personID, spaceID string, action domain.SpaceAction) (domain.Space, error) {
	person, err := findActivePerson(reader, personID)
	if err != nil {
		return domain.Space{}, err
	}
	space, err := reader.FindSpace(spaceID)
	if err != nil {
		return domain.Space{}, err
	}
	roles, err := reader.ListSpaceRoles(personID)
	if err != nil {
		return domain.Space{}, err
	}
	if !domain.MayInSpace(person, space, roles[spaceID], domain.ReadSpace) {
		return domain.Space{}, domain.ErrNotFound
	}
	if !domain.MayInSpace(person, space, roles[spaceID], action) {
		return domain.Space{}, domain.Refuse(domain.ErrForbidden, "You can read this space but not do this in it. Ask a lead of the space.")
	}
	return space, nil
}

func listReadableSpaces(reader domain.Reader, person domain.Person) ([]domain.Space, error) {
	spaces, err := reader.ListSpaces()
	if err != nil {
		return nil, err
	}
	roles, err := reader.ListSpaceRoles(person.ID)
	if err != nil {
		return nil, err
	}
	readable := make([]domain.Space, 0, len(spaces))
	for _, space := range spaces {
		if domain.MayInSpace(person, space, roles[space.ID], domain.ReadSpace) {
			readable = append(readable, space)
		}
	}
	return readable, nil
}
