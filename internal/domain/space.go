package domain

import (
	"slices"
	"strings"
	"time"
	"unicode/utf8"
)

const maxSpaceNameLetters = 80

type Visibility string

const (
	OpenToWorkspace Visibility = "open"
	MembersOnly     Visibility = "private"
)

func (v Visibility) IsValid() bool {
	return v == OpenToWorkspace || v == MembersOnly
}

type SpaceRole string

const (
	NoSpaceRole SpaceRole = ""
	SpaceLead   SpaceRole = "lead"
	SpaceEditor SpaceRole = "editor"
	SpaceViewer SpaceRole = "viewer"
)

func (r SpaceRole) IsValid() bool {
	return r == SpaceLead || r == SpaceEditor || r == SpaceViewer
}

type Space struct {
	ID         string     `json:"id"`
	Name       string     `json:"name"`
	Visibility Visibility `json:"visibility"`
	CreatedAt  time.Time  `json:"createdAt"`
}

// ParseSpaceName returns the name without spaces around it, or a refusal.
func ParseSpaceName(raw string) (string, error) {
	return parseTitle(raw, "name", maxSpaceNameLetters)
}

func parseTitle(raw, field string, maxLetters int) (string, error) {
	title := strings.TrimSpace(raw)
	if title == "" {
		return "", Refuse(ErrInvalidInput, "Enter a "+field+".")
	}
	if utf8.RuneCountInString(title) > maxLetters {
		return "", Refuse(ErrInvalidInput, "This "+field+" is too long. Make it shorter.")
	}
	return title, nil
}

type SpaceMember struct {
	SpaceID  string    `json:"spaceId"`
	PersonID string    `json:"personId"`
	Role     SpaceRole `json:"role"`
	Name     string    `json:"name"`
	Email    string    `json:"email"`
}

type SpaceAction int

const (
	ReadSpace SpaceAction = iota + 1
	EditSpace
	ManageSpace
)

// MayInSpace is the one rule about who may do what in a space.
// Everybody reads and edits an open space, except its viewers. A private space is for its members.
func MayInSpace(person Person, space Space, role SpaceRole, action SpaceAction) bool {
	if !person.IsActive() || space.ID == "" {
		return false
	}
	if person.IsActiveAdmin() {
		return true
	}
	isOpen := space.Visibility == OpenToWorkspace
	switch action {
	case ReadSpace:
		return isOpen || role.IsValid()
	case EditSpace:
		return role == SpaceLead || role == SpaceEditor || (isOpen && role != SpaceViewer)
	case ManageSpace:
		return role == SpaceLead
	default:
		return false
	}
}

// SpaceScope is the list of spaces that a read may return rows from.
// The zero value allows nothing, so a forgotten scope shows nothing.
type SpaceScope struct {
	spaceIDs []string
}

func ScopeOfSpaces(spaceIDs ...string) SpaceScope {
	return SpaceScope{spaceIDs: slices.Clone(spaceIDs)}
}

func (s SpaceScope) Allows(spaceID string) bool {
	return slices.Contains(s.spaceIDs, spaceID)
}

func (s SpaceScope) SpaceIDs() []string {
	return slices.Clone(s.spaceIDs)
}

type SpaceReader interface {
	FindSpace(spaceID string) (Space, error)
	ListSpaces() ([]Space, error)
	ListSpaceRoles(personID string) (map[string]SpaceRole, error)
	ListSpaceMembers(scope SpaceScope) ([]SpaceMember, error)
}

type SpaceWriter interface {
	InsertSpace(space Space) error
	UpdateSpace(space Space) error
	SaveSpaceMember(member SpaceMember) error
	DeleteSpaceMember(spaceID, personID string) error
}
