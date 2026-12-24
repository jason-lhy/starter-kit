# Spaces

A space is a place for a part of the team, open to everybody or private.

## Sub-features

- `create` makes a space.
- `members` gives people a role: lead, editor or viewer.
- `private` hides a space from everybody who is not in it.

## How to get to it (user POV)

- Button "New space" on the left.
- Tab "Settings" of a space, for its name, who can see it and its members.

## Driving it with Playwright

Preconditions: `app.signIn(OWNER)` and `app.join(owner, 'ana@example.com')`.

- **Create.** `app.createPrivateSpace(owner, 'Salaries')`. The heading says "Salaries". The other person has no link "Salaries" after a reload.
- **Add.** `app.addViewer(owner, 'ana@example.com')`. The list "Members" has the address, and the other person finds the space after a reload.
- **Only read.** A viewer sees the settings without the button "Add member".
- **Remove.** `app.removeMember(owner, 'ana@example.com')`. The page of the space says "This page does not exist, or you cannot see it" to them.

## Gotchas

- Admins see every space, also private ones. Try access with a member, never with the owner.
- Changes of others show after a reload or when the tab comes back to the front.
- A private space needs a lead. The app refuses to remove the last one.
