---
name: verify
description: Try this web app in a real browser like a person would, and record the proof. Use it after every change that somebody can see, when a feature is done, and before you say that something works.
---

# Verify

Made with pstack's `create-verification-skill`, for this app. It runs in a browser. The harness is Playwright with the people and the server of `web/e2e/app.ts`.

## Launch

`make build`. Nothing else has to run: each test starts its own server with an empty database on a free port, and stops it afterwards. Tests can run side by side, also beside `make dev`.

## Doctor

`npm --prefix web run browser -- people` signs people in and takes about 5 seconds. If it fails, repair that first: `make setup` for a missing browser, `make build` for an old app.

## Drive

Write what you want to try as `web/e2e/<feature>.spec.ts`, or in a file you delete afterwards, and run it with `npm --prefix web run browser -- <feature>`.

- `app.signIn(OWNER)` gives you the page of an admin, `app.join(owner, 'ana@example.com')` that of an invited member. `app.createPrivateSpace`, `app.addViewer` and `app.removeMember` do what their names say, and `app.openPrivateSpaceWithViewer` does all of it at once.
- Find things by role and name, as a person does: `page.getByRole('button', { name: 'New note' })`. Read the page of the feature in `features/` first: [the map](features/README.md).
- Do what the plan promises. Do it also as a viewer, as somebody outside the space, and twice in a row.
- Break it on purpose: no connection, very long text, something that was deleted meanwhile.
- Look at pictures of each new page in light, dark and at phone width, and compare them with the pages beside it: same edges, same components, no cut text.

## Evidence

Each line under "How we will know it works" in `docs/plans/<feature>.md` is a promise. A browser test with exactly that name proves it.

- `make ship` records the promises of every feature that changed. `make proof` records all of them.
- `proof/index.html` shows for each promise whether it passed, a recording of each person and a picture of their last screen.
- Open every picture yourself and check that it shows what the promise says. A test can pass and prove too little. Then change the test.
- The test does what a person does. It never writes into the database, calls the server directly or fakes an answer, except to show a lost connection.
- Never write a proof by hand and never edit the folder `proof`.
- `make pull-request` attaches the proof to the pull request or merge request.

## Cleanup

Tests stop their own server and delete its data. Delete the files you wrote only to try something. `proof` stays until the next recording and is not committed.

## When a feature is done

1. Read `skills/create-verification-skill/SKILL.md` of pstack, part 3, and its example of a feature map. This skill exists already, so do only that part.
2. Write `features/<feature>.md` with the four headings of the pages beside it, and add its line to `features/README.md`. Write it from what you did in the browser, not from the code.
3. `make ship`, then look at the proof.

When `/correct` is due, also follow `skills/maintain-verification-skill/SKILL.md` of pstack for this skill, one feature after the other and without helpers. The owner gets the changes like any other change.
