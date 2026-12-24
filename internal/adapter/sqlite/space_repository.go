package sqlite

import "app/internal/domain"

type spaceRow struct {
	ID         string `db:"id"`
	Name       string `db:"name"`
	Visibility string `db:"visibility"`
	CreatedAt  int64  `db:"created_at"`
}

func (r spaceRow) toSpace() domain.Space {
	return domain.Space{
		ID:         r.ID,
		Name:       r.Name,
		Visibility: domain.Visibility(r.Visibility),
		CreatedAt:  fromMillis(r.CreatedAt),
	}
}

type spaceMemberRow struct {
	SpaceID  string `db:"space_id"`
	PersonID string `db:"person_id"`
	Role     string `db:"role"`
	Name     string `db:"name"`
	Email    string `db:"email"`
}

func (r spaceMemberRow) toSpaceMember() domain.SpaceMember {
	return domain.SpaceMember{
		SpaceID:  r.SpaceID,
		PersonID: r.PersonID,
		Role:     domain.SpaceRole(r.Role),
		Name:     r.Name,
		Email:    r.Email,
	}
}

func (t transaction) FindSpace(spaceID string) (domain.Space, error) {
	var row spaceRow
	err := t.findOne(&row, `SELECT id, name, visibility, created_at FROM spaces WHERE id = ?`, spaceID)
	return row.toSpace(), err
}

func (t transaction) ListSpaces() ([]domain.Space, error) {
	var rows []spaceRow
	err := t.tx.Select(&rows, `SELECT id, name, visibility, created_at FROM spaces ORDER BY created_at, id`)
	return mapRows(rows, spaceRow.toSpace), err
}

func (t transaction) ListSpaceRoles(personID string) (map[string]domain.SpaceRole, error) {
	var rows []spaceMemberRow
	if err := t.tx.Select(&rows, `SELECT space_id, role FROM space_members WHERE person_id = ?`, personID); err != nil {
		return nil, err
	}
	roles := make(map[string]domain.SpaceRole, len(rows))
	for _, row := range rows {
		roles[row.SpaceID] = domain.SpaceRole(row.Role)
	}
	return roles, nil
}

func (t transaction) ListSpaceMembers(scope domain.SpaceScope) ([]domain.SpaceMember, error) {
	spaceIDs, err := scopeArgument(scope)
	if err != nil {
		return nil, err
	}
	var rows []spaceMemberRow
	err = t.tx.Select(&rows, `
SELECT member.space_id, member.person_id, member.role, person.name, person.email
FROM space_members AS member JOIN people AS person ON person.id = member.person_id
WHERE member.space_id IN (SELECT value FROM json_each(?))
ORDER BY person.name COLLATE NOCASE, person.id`, spaceIDs)
	return mapRows(rows, spaceMemberRow.toSpaceMember), err
}

func (t transaction) InsertSpace(space domain.Space) error {
	return t.change(`INSERT INTO spaces (id, name, visibility, created_at) VALUES (?, ?, ?, ?)`,
		space.ID, space.Name, space.Visibility, toMillis(space.CreatedAt))
}

func (t transaction) UpdateSpace(space domain.Space) error {
	return t.changeOne(`UPDATE spaces SET name = ?, visibility = ? WHERE id = ?`, space.Name, space.Visibility, space.ID)
}

func (t transaction) SaveSpaceMember(member domain.SpaceMember) error {
	return t.change(`
INSERT INTO space_members (space_id, person_id, role) VALUES (?, ?, ?)
ON CONFLICT (space_id, person_id) DO UPDATE SET role = excluded.role`,
		member.SpaceID, member.PersonID, member.Role)
}

func (t transaction) DeleteSpaceMember(spaceID, personID string) error {
	return t.changeOne(`DELETE FROM space_members WHERE space_id = ? AND person_id = ?`, spaceID, personID)
}
