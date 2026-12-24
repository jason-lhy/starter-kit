import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { git, readAtBase } from './project.mjs'

const APPROVALS = 'owner-approved'
const REMOVES_DATA = /(?<!\bON\s+)\b(DROP(?!\s+(INDEX|TRIGGER|VIEW)\b)|DELETE|TRUNCATE)\b/i
const TEST = /^(func Test\w+|\s*test\()/gm

const DECISIONS = [
  {
    files: /^(rules\/|\.claude\/|\.githooks\/|Makefile$|AGENTS\.md$)/,
    what: 'The rules that protect this app change',
  },
  { files: /^docs\/plans\//, what: 'A plan is new or changes' },
  {
    files: /^internal\/adapter\/sqlite\/migrations\//,
    what: 'What the app stores changes',
  },
  {
    files: /^(go\.mod|web\/package\.json)$/,
    what: 'The app uses other code from outside',
  },
  {
    files: /^web\/e2e\/pictures\//,
    what: 'The look of the app changes. Open these pictures and compare',
  },
  {
    files: /^(Dockerfile$|deploy\/)/,
    what: 'The way the app runs on the server changes',
  },
]

function changedFiles(root, base) {
  const changed = git(root, 'diff', '--name-only', '--no-renames', '-z', base).split('\0')
  const added = git(root, 'ls-files', '--others', '--exclude-standard', '-z').split('\0')
  return [...new Set([...changed, ...added])].filter(Boolean).sort()
}

function isTestFile(name) {
  return /_test\.go$|^web\/(e2e|tests)\/.*\.ts$|^rules\/.*\.test\.mjs$/.test(name)
}

function countTests(names, read) {
  return names.reduce((count, name) => count + (read(name)?.match(TEST)?.length ?? 0), 0)
}

function removesData(text) {
  const [change = ''] = text.split('-- +goose Down')
  return REMOVES_DATA.test(change)
}

export function decisionsForOwner(root, base) {
  if (!base) return []
  const changed = changedFiles(root, base)
  const contentOf = (name) => (existsSync(join(root, name)) ? readFileSync(join(root, name)) : Buffer.from('deleted'))
  const decisions = DECISIONS.map(({ files, what }) => ({
    what,
    files: changed.filter((name) => files.test(name)),
  }))
  const removing = changed.filter((name) => /^internal\/.*\.sql$/.test(name) && removesData(contentOf(name).toString()))
  decisions.push({
    what: 'DATA IS DELETED when this version starts, and it does not come back',
    files: removing,
  })

  const testFiles = changed.filter(isTestFile)
  const before = countTests(testFiles, (name) => readAtBase(root, base, name))
  const after = countTests(testFiles, (name) => contentOf(name).toString())
  if (after < before) {
    decisions.push({
      what: `There are ${before - after} fewer tests than before`,
      files: testFiles,
    })
  }

  return decisions
    .filter((decision) => decision.files.length > 0)
    .map((decision) => {
      const hash = createHash('sha256').update(decision.what)
      for (const name of decision.files) hash.update(`\0${name}\0`).update(contentOf(name))
      return { ...decision, mark: hash.digest('hex') }
    })
}

function approvalsFile(root) {
  return resolve(root, git(root, 'rev-parse', '--git-dir').trim(), APPROVALS)
}

function readApprovals(root) {
  const file = approvalsFile(root)
  return new Set(existsSync(file) ? readFileSync(file, 'utf8').split('\n') : [])
}

export function openDecisions(root, base) {
  const approved = readApprovals(root)
  return decisionsForOwner(root, base).filter((decision) => !approved.has(decision.mark))
}

export async function askOwner(root, base) {
  const open = openDecisions(root, base)
  if (open.length === 0) return console.log('Nothing needs your yes.')
  if (!process.stdin.isTTY) {
    console.log('Only the owner can do this, in their own terminal: make approve')
    process.exitCode = 1
    return
  }
  const terminal = createInterface({
    input: process.stdin,
    output: process.stdout,
  })
  const approved = []
  for (const { what, files, mark } of open) {
    console.log(`\n${what}:\n${files.map((name) => `  ${name}`).join('\n')}`)
    const answer = await terminal.question('Do you want this? Type yes, or press Enter for no: ')
    if (answer.trim().toLowerCase() === 'yes') approved.push(mark)
  }
  terminal.close()
  writeFileSync(approvalsFile(root), [...readApprovals(root), ...approved].filter(Boolean).join('\n') + '\n')
  console.log(`\nYou said yes to ${approved.length} of ${open.length}. If a file changes again, you are asked again.`)
}
