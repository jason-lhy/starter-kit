import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'

const PLUGIN = 'pstack@cursor-plugins'
const NOT_INSTALLED = 'pstack is not installed for this project. Run `make setup`, then start a new session.'
const projectDir = process.env.CLAUDE_PROJECT_DIR

function refuse(reason) {
  process.stderr.write(`${reason}\n`)
  process.exit(2)
}

function findPotetoMode() {
  const configDir = process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), '.claude')
  const file = join(configDir, 'plugins/installed_plugins.json')
  if (!existsSync(file)) return null
  const installs = JSON.parse(readFileSync(file, 'utf8')).plugins[PLUGIN] ?? []
  const install = installs.find((entry) => entry.scope === 'user' || entry.projectPath === projectDir)
  if (!install) return null
  const skill = join(install.installPath, 'skills/poteto-mode/SKILL.md')
  return existsSync(skill) ? skill : null
}

async function greet(skill) {
  console.log(readFileSync(join(projectDir, '.claude/skills/architect-companion/SKILL.md'), 'utf8'))
  console.log(
    skill
      ? `Before any other step, use the Read tool on ${skill} and follow it. AGENTS.md and the architect companion win where they differ from it. Edits are refused until you have read it.`
      : NOT_INSTALLED,
  )
  const { whyCorrectIsDue } = await import('../../rules/correct-due.mjs')
  const due = whyCorrectIsDue(projectDir)
  if (due) console.log(due)
}

try {
  const input = JSON.parse(readFileSync(0, 'utf8'))
  const readMarks = join(tmpdir(), 'kit-pstack-read')
  const mark = join(readMarks, input.session_id)
  const skill = findPotetoMode()
  if (input.hook_event_name === 'SessionStart') {
    rmSync(mark, { force: true })
    await greet(skill)
  } else if (input.hook_event_name === 'PostToolUse') {
    if (skill && input.tool_input.file_path === skill) {
      mkdirSync(readMarks, { recursive: true })
      writeFileSync(mark, '')
    }
  } else if (!skill) {
    refuse(NOT_INSTALLED)
  } else if (!existsSync(mark)) {
    refuse(`Read ${skill} with the Read tool first, then repeat this edit.`)
  }
} catch (error) {
  refuse(`The pstack check could not run: ${error.message}. Run \`make setup\`.`)
}
