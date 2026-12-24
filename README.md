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
- **You can watch the proof.** The plan lists promises like "Somebody who is removed cannot open it any more". The computer does each one in a real browser and records it, with a picture of the last screen of every person. A promise without a test is `NOT SAFE TO SHIP`.
- **You say yes by pressing Merge.** The pull request says in plain words what you decide, and shows the pictures and recordings. You need no terminal for it, a phone is enough.
- Agents work with [pstack](https://github.com/cursor/plugins) in poteto mode, as an architect who explains things without code words.

## Start

You need a computer with a Mac or Linux (on Windows, [WSL](https://learn.microsoft.com/windows/wsl/install)), a [GitHub](https://github.com) or GitLab account, and [Claude Code](https://claude.com/claude-code). You do not need to know git or write code.

Open Claude Code and paste this:

> Make a new app for me from https://github.com/jason-lhy/starter-kit. Read its docs/first-start.md and do everything in it. Ask me only what I alone can know.

It asks for the name and the colour of your app and shows it to you. Then say what you need, for example:

> My team should write down repair jobs, who works on each, and when it is ready.

The agent asks you what it cannot know, at most three questions at a time, each with an answer it recommends. "Yes" takes its answers, and "enough, decide the rest" ends the questions. It tells you what it understood and waits for your yes. For a new page it then asks whether you want to see first how it could look: two versions to click through, with nothing real in them. Then it writes a plan in plain words. Read it, change what is wrong, say yes.

You can also ask for both yourself: "grill me", or "show me first how it would look".

## Every change

1. You say what you want. The agent builds it and checks it.
2. It sends you a link. On that page you read what changes and what you decide, and see a picture and a recording of each promise.
3. If it is what you wanted, press the green **Merge** button. If not, tell the agent what is wrong.

You can also say "show me the app" to try it first, "undo the last change", or "what are we waiting for?".

## Put it on a server

See [docs/setup.md](docs/setup.md): Google sign-in, domain, backups, restore.

## What this cannot promise

- There is no CI. The checks run on your computer, before a push. Somebody who wants to get around them can, also an agent that uses your account. Give an agent its own GitHub account without admin rights, and protect `main`.
- The checks see how the app is built. They cannot see whether it is what you wanted, or whether a test proves enough. Watch the recordings and try every change.
- The rule about reading poteto mode works in Claude Code. Other agents only find it in `AGENTS.md`.
- One server, one database file. That is enough for a team, not for a million visitors.

MIT licence. The font is Plus Jakarta Sans, SIL Open Font License 1.1. The interview is based on [grilling](https://github.com/mattpocock/skills) by Matt Pocock, MIT licence.
