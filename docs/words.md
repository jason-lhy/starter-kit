# Words

One thing has one word, in code, in the database and on the screen.

| Word | Table | What it is |
|---|---|---|
| person | `people` | Somebody who can sign in, or could before they were suspended |
| admin | | A person who invites and suspends people and sees every space |
| invitation | `invitations` | Lets one email address join once, for 7 days |
| session | `sessions` | One browser in which a person is signed in |
| sign-in attempt | `sign_in_attempts` | What the server remembers while somebody is at Google |
| space | `spaces` | A place for a part of the team: open to everybody, or private |
| member | `space_members` | A person with a role in a space: lead, editor or viewer |
| note | `notes` | A short text that the people of a space share |
