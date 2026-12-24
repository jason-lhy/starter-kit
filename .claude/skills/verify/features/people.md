# People

Admins decide who is in the app. Nobody gets in without an invitation.

## Sub-features

- `invite` lets one email address join for 7 days, `withdraw` ends that.
- `join` happens with the first sign-in of an invited person.
- `suspend` signs a person out and keeps them out, until an admin lets them in again.

## How to get to it (user POV)

- "People" on the left.
- An invited person opens the address of the app and signs in.

## Driving it with Playwright

Preconditions: `app.signIn(OWNER)`. The owner is the only person and an admin.

- **Invite.** Button "Invite somebody", field "Email", button "Invite". The list "Invitations" has the address.
- **Join.** `app.join(owner, 'ana@example.com')` does both steps. The list "People" has "Ana" after a reload.
- **Suspend.** Button "Change Ana", menu item "Suspend", then the button "Suspend". The next click of Ana leads to the page to sign in.
- **Stranger.** `app.openPage()` and sign in with another address. An alert says "This account has no invitation".

## Gotchas

- The app sends no email. The admin tells the person.
- The tests sign in on a page that only exists on this computer. Signing in with Google can only be tried on a real server.
- There is always one admin. The app refuses to remove the last one.
