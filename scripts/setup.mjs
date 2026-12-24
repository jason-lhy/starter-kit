import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')

function run(command, ...args) {
  console.log(`\n> ${command} ${args.join(' ')}`)
  return spawnSync(command, args, { cwd: root, stdio: 'inherit' }).status === 0
}

function need(isDone, whatToDo) {
  if (isDone) return
  console.error(`\nSetup stopped. ${whatToDo}`)
  process.exit(1)
}

const isNodeNewEnough = Number(process.versions.node.split('.')[0]) >= 24
need(isNodeNewEnough, 'Install Node 24 or newer from https://nodejs.org')
need(run('go', 'version'), 'Install Go from https://go.dev/dl')
need(run('npm', '--prefix', 'web', 'ci'), 'The web packages could not be loaded. Check the internet connection.')
need(run('go', 'mod', 'download'), 'The Go packages could not be loaded. Check the internet connection.')
need(run('git', 'config', 'core.hooksPath', '.githooks'), 'This folder is not a git repository yet: run git init.')
need(
  run('npm', '--prefix', 'web', 'exec', '--', 'playwright', 'install', 'chromium'),
  'The browser for the tests could not be loaded.',
)
if (!existsSync(join(root, 'web/e2e/pictures', process.platform))) {
  need(run('make', 'pictures'), 'The pictures of the look for this kind of computer could not be taken.')
}

const hasPstack =
  run('claude', 'plugin', 'marketplace', 'add', 'cursor/plugins') &&
  run('claude', 'plugin', 'install', 'pstack@cursor-plugins', '--scope', 'project')
need(hasPstack, 'Install Claude Code from https://claude.com/claude-code, then run make setup again.')

console.log('\nReady. Start the app with: make dev')
