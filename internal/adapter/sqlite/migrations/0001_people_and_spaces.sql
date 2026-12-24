-- +goose Up
CREATE TABLE people (
    id TEXT PRIMARY KEY,
    sign_in_id TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL CHECK (email = lower(email)),
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'member')),
    suspended INTEGER NOT NULL DEFAULT 0 CHECK (suspended IN (0, 1)),
    created_at INTEGER NOT NULL,
    last_seen_at INTEGER NOT NULL
) STRICT;

CREATE INDEX people_by_email ON people(email);

CREATE TABLE sessions (
    id TEXT PRIMARY KEY,
    person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
) STRICT;

CREATE INDEX sessions_by_person ON sessions(person_id);

CREATE TABLE sign_in_attempts (
    state TEXT PRIMARY KEY,
    code_verifier TEXT NOT NULL,
    nonce TEXT NOT NULL,
    redirect_to TEXT NOT NULL,
    expires_at INTEGER NOT NULL
) STRICT;

CREATE TABLE invitations (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE CHECK (email = lower(email)),
    role TEXT NOT NULL CHECK (role IN ('admin', 'member')),
    invited_by_id TEXT REFERENCES people(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
) STRICT;

CREATE TABLE spaces (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    visibility TEXT NOT NULL CHECK (visibility IN ('open', 'private')),
    created_at INTEGER NOT NULL
) STRICT;

CREATE TABLE space_members (
    space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
    person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('lead', 'editor', 'viewer')),
    PRIMARY KEY (space_id, person_id)
) STRICT;

CREATE INDEX space_members_by_person ON space_members(person_id);

INSERT INTO spaces (id, name, visibility, created_at) VALUES ('space_general', 'General', 'open', 0);

-- +goose Down
DROP TABLE space_members;
DROP TABLE spaces;
DROP TABLE invitations;
DROP TABLE sign_in_attempts;
DROP TABLE sessions;
DROP TABLE people;
