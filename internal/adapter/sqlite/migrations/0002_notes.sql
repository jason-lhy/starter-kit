-- +goose Up
CREATE TABLE notes (
    id TEXT PRIMARY KEY,
    space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    text TEXT NOT NULL,
    version INTEGER NOT NULL CHECK (version > 0),
    changed_by_id TEXT NOT NULL REFERENCES people(id),
    created_at INTEGER NOT NULL,
    changed_at INTEGER NOT NULL
) STRICT;

CREATE INDEX notes_by_space ON notes(space_id, changed_at);

-- +goose Down
DROP TABLE notes;
