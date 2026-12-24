package domain_test

import (
	"testing"

	"app/internal/domain"
)

func TestWhoMayDoWhatInASpace(t *testing.T) {
	member := domain.Person{ID: "ana", Role: domain.WorkspaceMember}
	admin := domain.Person{ID: "olivia", Role: domain.WorkspaceAdmin}
	suspendedAdmin := domain.Person{ID: "sam", Role: domain.WorkspaceAdmin, Suspended: true}
	open, private := domain.OpenToWorkspace, domain.MembersOnly
	for _, rule := range []struct {
		name               string
		person             domain.Person
		visibility         domain.Visibility
		role               domain.SpaceRole
		read, edit, manage bool
	}{
		{"nobody, open", domain.Person{}, open, domain.SpaceLead, false, false, false},
		{"suspended admin, open", suspendedAdmin, open, domain.SpaceLead, false, false, false},
		{"admin, private", admin, private, domain.NoSpaceRole, true, true, true},
		{"member, open", member, open, domain.NoSpaceRole, true, true, false},
		{"viewer, open", member, open, domain.SpaceViewer, true, false, false},
		{"lead, open", member, open, domain.SpaceLead, true, true, true},
		{"member, private", member, private, domain.NoSpaceRole, false, false, false},
		{"viewer, private", member, private, domain.SpaceViewer, true, false, false},
		{"editor, private", member, private, domain.SpaceEditor, true, true, false},
		{"lead, private", member, private, domain.SpaceLead, true, true, true},
		{"unknown role, private", member, private, "boss", false, false, false},
	} {
		space := domain.Space{ID: "kitchen", Visibility: rule.visibility}
		for action, want := range map[domain.SpaceAction]bool{
			domain.ReadSpace: rule.read, domain.EditSpace: rule.edit, domain.ManageSpace: rule.manage, 0: rule.person == admin,
		} {
			if got := domain.MayInSpace(rule.person, space, rule.role, action); got != want {
				t.Errorf("%s, action %d: %v, want %v", rule.name, action, got, want)
			}
		}
	}
}
