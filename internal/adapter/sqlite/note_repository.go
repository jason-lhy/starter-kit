package sqlite

import "app/internal/domain"

type noteRow struct {
	ID            string `db:"id"`
	SpaceID       string `db:"space_id"`
	Title         string `db:"title"`
	Text          string `db:"text"`
	Version       int    `db:"version"`
	ChangedByID   string `db:"changed_by_id"`
	ChangedByName string `db:"changed_by_name"`
	CreatedAt     int64  `db:"created_at"`
	ChangedAt     int64  `db:"changed_at"`
}

func (r noteRow) toNote() domain.Note {
	return domain.Note{
		ID:            r.ID,
		SpaceID:       r.SpaceID,
		Title:         r.Title,
		Text:          r.Text,
		Version:       r.Version,
		ChangedByID:   r.ChangedByID,
		ChangedByName: r.ChangedByName,
		CreatedAt:     fromMillis(r.CreatedAt),
		ChangedAt:     fromMillis(r.ChangedAt),
	}
}

func (t transaction) FindNote(scope domain.SpaceScope, noteID string) (domain.Note, error) {
	spaceIDs, err := scopeArgument(scope)
	if err != nil {
		return domain.Note{}, err
	}
	var row noteRow
	err = t.findOne(&row, `
SELECT item.id, item.space_id, item.title, item.text, item.version, item.changed_by_id,
    person.name AS changed_by_name, item.created_at, item.changed_at
FROM notes AS item JOIN people AS person ON person.id = item.changed_by_id
WHERE item.space_id IN (SELECT value FROM json_each(?)) AND item.id = ?`, spaceIDs, noteID)
	return row.toNote(), err
}

func (t transaction) ListNotes(scope domain.SpaceScope) ([]domain.Note, error) {
	spaceIDs, err := scopeArgument(scope)
	if err != nil {
		return nil, err
	}
	var rows []noteRow
	err = t.tx.Select(&rows, `
SELECT item.id, item.space_id, item.title, item.text, item.version, item.changed_by_id,
    person.name AS changed_by_name, item.created_at, item.changed_at
FROM notes AS item JOIN people AS person ON person.id = item.changed_by_id
WHERE item.space_id IN (SELECT value FROM json_each(?))
ORDER BY item.changed_at DESC, item.id`, spaceIDs)
	return mapRows(rows, noteRow.toNote), err
}

func (t transaction) InsertNote(note domain.Note) error {
	return t.change(`
INSERT INTO notes (id, space_id, title, text, version, changed_by_id, created_at, changed_at)
VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
		note.ID, note.SpaceID, note.Title, note.Text, note.Version, note.ChangedByID,
		toMillis(note.CreatedAt), toMillis(note.ChangedAt))
}

func (t transaction) UpdateNote(note domain.Note) error {
	return t.changeOne(`UPDATE notes SET title = ?, text = ?, version = ?, changed_by_id = ?, changed_at = ? WHERE id = ?`,
		note.Title, note.Text, note.Version, note.ChangedByID, toMillis(note.ChangedAt), note.ID)
}

func (t transaction) DeleteNote(noteID string) error {
	return t.changeOne(`DELETE FROM notes WHERE id = ?`, noteID)
}
