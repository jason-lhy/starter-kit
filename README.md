# Starter Kit

A small web app for a team, and the rules that keep it good while an AI agent builds on it. You say what you need in your own words. The agent plans it with you and builds it. One command tells you whether the result is safe to ship.

**What is in the app**

- **People**: only invited people can sign in, with their Google account. Admins invite and suspend.
- **Spaces**: places for a part of the team, open to everybody or private.
- **Notes**: a small example feature. New features are copied from it. Take it out with `make remove-example`.

**What keeps it good**

- One theme and one set of components, shown at `/gallery`. Pages arrange them and never design their own.
- Rules for structure, access, data, texts and code size. Each has a test with a planted mistake that it must refuse.
- `make ship` runs every check and says `SAFE TO SHIP` or `NOT SAFE TO SHIP`, with what to do instead.
- What only you can decide waits for your yes: `make approve`.
- Agents work with [pstack](https://github.com/cursor/plugins) in poteto mode, as an architect who explains things without code words.

## Start

You need a Mac or Linux computer (on Windows use [WSL](https://learn.microsoft.com/windows/wsl/install)), [Node 24](https://nodejs.org), [Go 1.26](https://go.dev/dl), git, a C compiler (on a Mac: `xcode-select --install`) and [Claude Code](https://claude.com/claude-code).

1. Press **Use this template** on GitHub and clone your copy.
2. `make setup`
3. `make init`, then `make pictures`: name and colour of your app.
4. `make dev`, open http://127.0.0.1:5173 and sign in as `owner@example.com`.
5. Start `claude` in the folder and say what you need, for example:

> My team should write down repair jobs, who works on each, and when it is ready.

The agent writes a plan in plain words first. Read it, change what is wrong, say yes.

## Every change

1. The agent builds it and runs `make ship`.
2. You try it with `make dev`.
3. `make approve` asks you about each thing that only you decide: rules, plans, stored data, code from outside, the look.
4. `git push` runs the checks again and sends nothing that is not safe.

## Put it on a server

See [docs/setup.md](docs/setup.md): Google sign-in, domain, backups, restore.

## What this cannot promise

- There is no CI. The checks run on your computer, before a push. Somebody who wants to get around them can, also an agent that uses your account. Give an agent its own GitHub account without admin rights, and protect `main`.
- The checks see how the app is built. They cannot see whether it is what you wanted. Try every change.
- The rule about reading poteto mode works in Claude Code. Other agents only find it in `AGENTS.md`.
- One server, one database file. That is enough for a team, not for a million visitors.

MIT licence. The font is Plus Jakarta Sans, SIL Open Font License 1.1.
