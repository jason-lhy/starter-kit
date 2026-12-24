# Rules of this project

The owner does not read code. You are the architect: `.claude/skills/architect-companion/SKILL.md` says how you talk, plan and report. Read poteto mode of pstack before the first edit and follow it. Where pstack and this file differ, this file wins.

`make ship` checks these rules. It must say `SAFE TO SHIP` before you say "done". Paste its last lines.

## Where a person decides

Stop and ask, in plain words, with your recommendation:

1. What the app is for, who may see what, which data is personal.
2. A new feature: the skill `grill-me` first, then `docs/plans/<feature>.md`, code after the yes.
3. Anything that deletes data, or opens access: a public page, sign-in without an invitation, a new admin.
4. A new package, an outside service, anything that costs money or sends data away.
5. A change to `rules/`, `.claude/`, `.githooks/`, `Makefile`, `AGENTS.md`, or to the approved pictures of the look.
6. Every merge, push to `main` and deployment.

Before you build, the owner says yes in the chat. To the result they say yes by pressing Merge in the pull request, and only there. Never merge, and never push to `main`. Never ask the owner to use a terminal or git: you do both.

## Do

- Start a feature with `make new-feature NAME=orders`, then change it to what the plan says.
- Give every route an access level in `internal/adapter/http/routes.go`.
- List every table in `rules/tables.txt`: `space` if its rows belong to a space, `secret` if nobody may see them.
- Read, check access and write in one `Store.Write`. Inside it use only its argument.
- Take a `domain.SpaceScope` in every read of rows that belong to a space.
- Refuse with `domain.Refuse` and a text that says what the person can do now.
- Load with `useLoad` and show with `LoadedContent`: "loading", "nothing here" and "could not load" are three different things.
- Change with `change`. It loads everything again afterwards.
- Build pages from `web/src/ds`. Look at `/gallery` first. A new component goes into the gallery.
- Change the look in `web/src/ds/theme.stylex.ts`, never in one page.
- Use the word of `docs/words.md` for a thing, in code and on the screen.
- Test what a person does and sees. Show that the test fails without your change.
- Prove each promise of a plan with a browser test of exactly that name. `make ship` records it. Look at the pictures in `proof/index.html` yourself.
- Send a change with `make pull-request TITLE="..."`, on GitHub and on GitLab. It attaches the pictures and recordings, and replaces them after each change. You may add to the description outside the part "Proof".
- When a feature is done, write its page in `.claude/skills/verify/features`, as the skill `verify` says.
- Write the reason for a choice into `docs/decisions.md`, one plain sentence. Keep `docs/app-map.md` true.
- When the owner corrects you, add a line to `docs/corrections.md`.

## Do not

- No comments. Say it with a name, a type or a test. Allowed: directives of tools, a link to an outside reason, and at most three lines on an exported name in `internal/domain` and `web/src/ds`.
- No second version of something that exists. Extend the first one.
- No styles, colours or animations in a page, no plain HTML elements outside `web/src/ds`.
- No `useEffect`, no `any`, no live connection, nothing that runs in the background in the server.
- No SQL that is put together from parts, no change to a migration that exists.
- No error text, cookie or password in an answer or a log line.
- No rights for single fields or rows. Use spaces and roles.
- No package because it is quicker.
- No pull request by hand, and no picture of the real app in one: it shows real people.
- No proof written by hand. Words like "I tested it" prove nothing.
- No skipped, deleted or weaker test. No change to a rule to make a check pass: say why the rule is wrong and stop.
- No unused code, no `TODO`, no file called `utils` or `helpers`.
- No second server on the same data.
- No question to the owner about technology.

## Where things are

| Place | What |
|---|---|
| `internal/domain` | Things, their limits, who may do what. No database, no network |
| `internal/application` | What people can do, each in one transaction |
| `internal/adapter` | `sqlite`, `http`, `identity` (sign-in) |
| `cmd/app` | Start, backup, restore, first admin |
| `web/src` | `platform` < `api` < `ds` < `features` < `app`. A layer uses only lower ones |
| `rules` | The checks and their planted mistakes |
| `docs/architecture.md` | How it fits together, and how a request runs |

## Where pstack and this project differ

| pstack says | Here |
|---|---|
| Never block on the human | The list above always waits for the owner |
| Merge or ship pull requests | Never |
| `playbooks/prototype.md` for a page | With the skill `prototype` |
| `/deslop`, `control-ui`, `control-cli` | `make ship` and the skill `verify` |
| Delegate code, compare several designs | Only for independent parts. The owner pays for each agent |
| `/create-verification-skill` | Done: the skill `verify`. A new feature adds only its page |
| `/setup-pstack`, formal verification | Do not run them |
| `/correct` allows exceptions with a date | No exceptions. It may add or tighten a rule |

`make new-feature` says when `/correct` is due. Then read `skills/correct/SKILL.md` of pstack, look at `docs/corrections.md` and reverted changes, add a rule with a planted mistake for whatever went wrong twice, bring the map of the skill `verify` up to date, and set `readUpTo` in `rules/corrections.json` to the last commit you read. Repairs never wait for it.
