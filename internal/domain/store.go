package domain

import "context"

// Reader has every read of every feature.
type Reader interface {
	PeopleReader
	SessionReader
	InvitationReader
	SpaceReader
	NoteReader
}

// Writer can read what it changes, so that a check and the write that depends on it cannot drift apart.
type Writer interface {
	Reader
	PeopleWriter
	SessionWriter
	InvitationWriter
	SpaceWriter
	NoteWriter
}

// Store runs each function in one transaction. If a change returns an error, nothing of it is saved.
// Inside a function use only its argument: the store has one connection, so another call would wait forever.
type Store interface {
	Read(ctx context.Context, look func(Reader) error) error
	Write(ctx context.Context, change func(Writer) error) error
}
