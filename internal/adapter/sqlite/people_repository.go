package sqlite

import "app/internal/domain"

type personRow struct {
	ID         string `db:"id"`
	SignInID   string `db:"sign_in_id"`
	Email      string `db:"email"`
	Name       string `db:"name"`
	Role       string `db:"role"`
	Suspended  bool   `db:"suspended"`
	CreatedAt  int64  `db:"created_at"`
	LastSeenAt int64  `db:"last_seen_at"`
}

func (r personRow) toPerson() domain.Person {
	return domain.Person{
		ID:         r.ID,
		SignInID:   r.SignInID,
		Email:      r.Email,
		Name:       r.Name,
		Role:       domain.WorkspaceRole(r.Role),
		Suspended:  r.Suspended,
		CreatedAt:  fromMillis(r.CreatedAt),
		LastSeenAt: fromMillis(r.LastSeenAt),
	}
}

func (t transaction) FindPerson(personID string) (domain.Person, error) {
	var row personRow
	err := t.findOne(&row, `
SELECT id, sign_in_id, email, name, role, suspended, created_at, last_seen_at
FROM people WHERE id = ?`, personID)
	return row.toPerson(), err
}

func (t transaction) FindPersonByEmail(email string) (domain.Person, error) {
	var row personRow
	err := t.findOne(&row, `
SELECT id, sign_in_id, email, name, role, suspended, created_at, last_seen_at
FROM people WHERE email = ? ORDER BY suspended DESC LIMIT 1`, email)
	return row.toPerson(), err
}

func (t transaction) FindPersonBySignInID(signInID string) (domain.Person, error) {
	var row personRow
	err := t.findOne(&row, `
SELECT id, sign_in_id, email, name, role, suspended, created_at, last_seen_at
FROM people WHERE sign_in_id = ?`, signInID)
	return row.toPerson(), err
}

func (t transaction) ListPeople() ([]domain.Person, error) {
	var rows []personRow
	err := t.tx.Select(&rows, `
SELECT id, sign_in_id, email, name, role, suspended, created_at, last_seen_at
FROM people ORDER BY name COLLATE NOCASE, id`)
	return mapRows(rows, personRow.toPerson), err
}

func (t transaction) InsertPerson(person domain.Person) error {
	return t.change(`
INSERT INTO people (id, sign_in_id, email, name, role, suspended, created_at, last_seen_at)
VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
		person.ID, person.SignInID, person.Email, person.Name, person.Role, person.Suspended,
		toMillis(person.CreatedAt), toMillis(person.LastSeenAt))
}

func (t transaction) UpdatePerson(person domain.Person) error {
	return t.changeOne(`
UPDATE people SET email = ?, name = ?, role = ?, suspended = ?, last_seen_at = ? WHERE id = ?`,
		person.Email, person.Name, person.Role, person.Suspended, toMillis(person.LastSeenAt), person.ID)
}
