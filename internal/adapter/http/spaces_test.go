package httpadapter_test

import (
	"net/http"
	"slices"
	"testing"

	"app/internal/apptest"
	"app/internal/domain"
)

func spaceNamesOf(browser *apptest.Browser) []string {
	var spaces []domain.Space
	browser.Get("/api/spaces").Expect(http.StatusOK).Into(&spaces)
	names := make([]string, 0, len(spaces))
	for _, space := range spaces {
		names = append(names, space.Name)
	}
	return names
}

func TestPrivateSpaceIsHiddenFromEverybodyElse(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	insider := world.Join(owner, "in@example.com")
	outsider := world.Join(owner, "out@example.com")
	world.SpaceWith(insider, "private", nil)
	if names := spaceNamesOf(insider); !slices.Equal(names, []string{"General", "Kitchen"}) {
		t.Errorf("insider sees %v", names)
	}
	if names := spaceNamesOf(outsider); !slices.Equal(names, []string{"General"}) {
		t.Errorf("outsider sees %v", names)
	}
}

func TestSpaceKeepsWhatAChangeDoesNotName(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	spaceID := world.SpaceWith(owner, "private", nil)
	var space domain.Space
	owner.Do(http.MethodPatch, "/api/spaces/"+spaceID, map[string]string{"name": "Bar"}).Expect(http.StatusOK).Into(&space)
	if space.Name != "Bar" || space.Visibility != domain.MembersOnly {
		t.Errorf("space is %+v", space)
	}
	owner.Do(http.MethodPatch, "/api/spaces/"+spaceID, map[string]string{"name": "  "}).ExpectError(http.StatusBadRequest, "invalid_input")
}

func TestPrivateSpaceKeepsALead(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	lead := world.Join(owner, "lead@example.com")
	spaceID := world.SpaceWith(lead, "private", nil)
	memberPath := "/api/spaces/" + spaceID + "/members/" + lead.Me.ID
	lead.Do(http.MethodDelete, memberPath, nil).ExpectError(http.StatusBadRequest, "invalid_input")
	lead.Do(http.MethodPut, memberPath, map[string]string{"role": "viewer"}).ExpectError(http.StatusBadRequest, "invalid_input")
	lead.Do(http.MethodPatch, "/api/spaces/"+spaceID, map[string]string{"name": "Still mine"}).Expect(http.StatusOK)
}

func TestRemovedMemberNoLongerSeesThePrivateSpace(t *testing.T) {
	world := apptest.NewWorld(t)
	owner := world.Owner()
	member := world.Join(owner, "ana@example.com")
	spaceID := world.SpaceWith(owner, "private", map[*apptest.Browser]string{member: "editor"})
	member.Get("/api/spaces/" + spaceID + "/members").Expect(http.StatusOK)
	owner.Do(http.MethodDelete, "/api/spaces/"+spaceID+"/members/"+member.Me.ID, nil).Expect(http.StatusNoContent)
	member.Get("/api/spaces/"+spaceID+"/members").ExpectError(http.StatusNotFound, "not_found")
}
