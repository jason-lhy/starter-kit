import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { decisionsForOwner } from '../rules/owner.mjs'
import { findBase, git, savedVersion } from '../rules/project.mjs'
import { PROOF_FOLDER } from '../rules/proof.mjs'
import { sendForReview } from '../rules/review.mjs'

const root = resolve(import.meta.dirname, '..')
const TARGET = 'main'

function stop(reason) {
  console.error(reason)
  process.exit(1)
}

function run(program, ...args) {
  return spawnSync(program, args, { cwd: root, stdio: 'inherit' }).status === 0
}

function readProof() {
  const file = join(root, PROOF_FOLDER, 'proofs.json')
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null
}

const branch = git(root, 'branch', '--show-current').trim()
const base = findBase(root)
const version = savedVersion(root, base)
const remotes = git(root, 'remote').split('\n')
const subjects = git(root, 'log', '--reverse', '--format=- %s', `${base}..HEAD`).trim()
const title = process.argv[2]?.trim()
if (!title) stop('Say what changes for the people who use the app: make pull-request TITLE="Orders can be cancelled"')
if (!branch || branch === TARGET) stop('Work on a branch of its own: git switch -c what-it-is-about')
if (!version) stop('Some changes are not committed.')
if (!subjects) stop('There is nothing new on this branch.')
if (!remotes.includes('origin')) stop('This project is not on GitHub or GitLab yet.')

if (!run('node', 'rules/ship.mjs', '--unless-checked')) process.exit(1)
if (readProof()?.version !== version && !run('node', 'rules/record-proof.mjs')) process.exit(1)
if (!run('git', 'push', '--set-upstream', 'origin', branch)) process.exit(1)
try {
  const remote = git(root, 'config', 'remote.origin.url').trim()
  const summary = `## What changes\n\n${subjects}`
  const { features } = readProof()
  const decisions = decisionsForOwner(root, base)
  console.log(sendForReview({ root, remote, branch, target: TARGET, title, summary, decisions, features }))
} catch (error) {
  stop(`The branch is sent, but the pull request is not complete. ${error.message}`)
}
