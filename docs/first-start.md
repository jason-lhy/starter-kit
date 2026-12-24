# First start

For the agent. The owner may not know git, a terminal or code. Do each step yourself. Say in one plain sentence what you do and why, and ask only for what is marked **owner**.

1. **Programs.** Check for git, [Node 24](https://nodejs.org), [Go 1.26](https://go.dev/dl), a C compiler, and [gh](https://cli.github.com) for GitHub or [glab](https://docs.gitlab.com/cli) for GitLab. Install what is missing, after a yes. If a password of the computer is needed, the **owner** types it.
2. **Account.** Run `gh auth login --web` or `glab auth login`. It opens the browser, and the **owner** presses the button there. Never ask for a password or a key in the chat.
3. **Name and colour.** Ask the **owner** for both, with a suggestion.
4. **Own project, private.** GitHub: `gh repo create NAME --private --clone --template jason-lhy/starter-kit`. GitLab: clone the kit, delete its `.git`, `git init -b main`, commit, then `glab repo create NAME --private` and send it.
5. **Set up**, in the new folder: `make setup`, `NAME="..." COLOUR="#..." make init`, `make pictures`.
6. **First change.** Send this as the first change with `make pull-request`, on a branch of its own. So the **owner** sees once how it works: open the link, look, press the green button.
7. **Protect.** In the settings of the project, let `main` change only through a pull request. If the plan of the owner does not offer this, say so.
8. **Show it.** Run `make dev` in the background, open http://127.0.0.1:5173 for the **owner**, and tell them to sign in as `owner@example.com`.
9. The rules of the project load when Claude starts in its folder. Ask the **owner** to open Claude Code there, and give them the exact folder. Tell them to write there in one sentence what their team needs, and that you ask them the rest. If they tell you here already, interview them here with `.claude/skills/grill-me/SKILL.md` of the new folder, write the plan as its `architect-companion` says, and leave the building to the session in the folder.
