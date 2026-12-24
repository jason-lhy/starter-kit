# Notes

A person writes short texts that everybody in the space can read.

## Sub-features

- `write` makes a note with a title and a text.
- `change` replaces them, and shows what somebody else changed meanwhile.
- `delete` removes a note after a question.

## How to get to it (user POV)

- Choose a space on the left. "Notes" is its first tab.
- Choose a note in the list to read, change or delete it.

## Driving it with Playwright

Preconditions: `app.signIn(OWNER)`. The space "General" exists in every new app.

- **Write.** Button "New note", fields "Title" and "Text", button "Create note". The list has a link with the title.
- **Change.** That link, button "Edit", button "Save note". The page shows the new text.
- **Change at the same time.** Two people press "Edit", both save. The second one sees the heading "Ana changed this note meanwhile" and both texts. Their own text is still in the field.
- **Delete.** Button "More for this note", menu item "Delete note", then the button "Delete note" in the question. The list says "No notes yet".
- **Only read.** A viewer sees the note and no button "New note" or "Edit".

## Gotchas

- "Delete note" is a menu item first and a button afterwards.
- On a phone the list of spaces is behind the button "Open navigation".
