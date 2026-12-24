import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { whyCorrectIsDue } from '../rules/correct-due.mjs'
import { planProblems } from '../rules/plans.mjs'
import { connect, nextMigration, readTemplate, rename } from './wiring.mjs'

const root = resolve(import.meta.dirname, '..')
const many = process.argv[2] ?? ''

function stop(reason) {
  console.error(reason)
  process.exit(1)
}

function singular(word) {
  if (word.endsWith('ies')) return `${word.slice(0, -3)}y`
  return word.endsWith('sses') || word.endsWith('xes') || word.endsWith('ches') ? word.slice(0, -2) : word.slice(0, -1)
}

if (!/^[a-z]{3,}s$/.test(many)) stop('Give one lower-case word for many of them: make new-feature NAME=orders')
if (existsSync(join(root, 'web/src/features', many))) stop(`There is a feature ${many} already.`)
const problems = planProblems(root, (name) => readFileSync(join(root, name), 'utf8'), many)
if (problems.length > 0) stop(problems.join('\n'))
const due = whyCorrectIsDue(root)
if (due) stop(due)

const feature = { one: singular(many), many }
for (const { name, text } of readTemplate(root)) {
  const path = basename(name) === 'notes.sql' ? nextMigration(root, many) : rename(name, feature)
  mkdirSync(dirname(join(root, path)), { recursive: true })
  writeFileSync(join(root, path), rename(text, feature))
  console.log(`new: ${path}`)
}
connect(root, feature)
spawnSync('make', ['format'], { cwd: root, stdio: 'ignore' })
console.log(`\n"${many}" works like Notes now. Next: change it step by step to what docs/plans/${many}.md says.`)
console.log(
  'One browser test for each promise of the plan, with its words as the name. The skill `verify` says the rest.',
)
console.log(`Add a line for \`${many}\` to docs/words.md.`)
