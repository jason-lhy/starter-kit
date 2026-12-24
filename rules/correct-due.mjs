import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { findBase, git } from './project.mjs'

const MOST_CHANGES = 10
const MOST_DAYS = 14
const SECONDS_IN_A_DAY = 86_400

function commitOfLastRun(root) {
  const { readUpTo } = JSON.parse(readFileSync(join(root, 'rules/corrections.json'), 'utf8'))
  try {
    return git(root, 'rev-parse', '--verify', '--quiet', `${readUpTo}^{commit}`).trim()
  } catch {
    return git(root, 'rev-list', '--max-parents=0', findBase(root)).trim().split('\n').at(-1)
  }
}

export function whyCorrectIsDue(root, now = Date.now()) {
  const base = findBase(root)
  if (!base) return null
  const last = commitOfLastRun(root)
  const changes = Number(git(root, 'rev-list', '--count', '--first-parent', `${last}..${base}`))
  const days = Math.floor((now / 1000 - Number(git(root, 'show', '-s', '--format=%ct', last))) / SECONDS_IN_A_DAY)
  if (changes < MOST_CHANGES && (changes === 0 || days < MOST_DAYS)) return null
  return `/correct is due: ${changes} changes and ${days} days since the last run. Run it before the next new feature.`
}
