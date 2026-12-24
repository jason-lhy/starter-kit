import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'

const project = resolve(import.meta.dirname, '..')
let folder
let skill

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'pstack-hook-'))
  skill = join(folder, 'pstack/skills/poteto-mode/SKILL.md')
})
afterEach(() => rmSync(folder, { recursive: true }))

function installPstack(entry = { scope: 'project', projectPath: project }) {
  mkdirSync(join(skill, '..'), { recursive: true })
  writeFileSync(skill, 'poteto mode')
  mkdirSync(join(folder, 'plugins'))
  const plugins = { 'pstack@cursor-plugins': [{ ...entry, installPath: join(folder, 'pstack') }] }
  writeFileSync(join(folder, 'plugins/installed_plugins.json'), JSON.stringify({ plugins }))
}

function runHook(name, event, { input, projectDir = project } = {}) {
  return spawnSync('node', [join(project, '.claude/hooks', name)], {
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: projectDir, CLAUDE_CONFIG_DIR: folder, TMPDIR: folder },
    input: input ?? JSON.stringify({ session_id: 'one', ...event }),
  })
}

const start = () => runHook('pstack.mjs', { hook_event_name: 'SessionStart' })
const edit = () => runHook('pstack.mjs', { hook_event_name: 'PreToolUse', tool_input: { file_path: 'a.go' } })
const read = (path) => runHook('pstack.mjs', { hook_event_name: 'PostToolUse', tool_input: { file_path: path } })

test('a session starts with the companion and the way to poteto mode', () => {
  installPstack()
  const { stdout, status } = start()
  assert.equal(status, 0)
  assert.match(stdout, /Architect companion/)
  assert.ok(stdout.includes(skill))
})

test('nothing is edited before poteto mode is read, and again after a new start', () => {
  installPstack()
  assert.equal(edit().status, 2)
  read('/other/SKILL.md')
  assert.equal(edit().status, 2)
  read(skill)
  assert.equal(edit().status, 0)
  start()
  assert.equal(edit().status, 2)
})

test('nothing is edited without pstack, or with pstack for another project only', () => {
  assert.match(edit().stderr, /make setup/)
  installPstack({ scope: 'project', projectPath: '/elsewhere' })
  assert.equal(edit().status, 2)
})

test('nothing is edited when the hook cannot read its input', () => {
  installPstack()
  assert.equal(runHook('pstack.mjs', null, { input: 'nonsense' }).status, 2)
})

test('a comment is sent back right after the edit', () => {
  const file = join(folder, 'orders.ts')
  writeFileSync(file, 'export const a = 1 // one\n')
  const { status, stderr } = runHook('after-edit.mjs', { tool_input: { file_path: file } }, { projectDir: folder })
  assert.equal(status, 2)
  assert.match(stderr, /no comments here/)
})
