import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { changedFiles, git, readAtBase } from './project.mjs'

const OUTSIDE_CODE = 'The app uses other code from outside'
const PACKAGES = 'web/package.json'
const REMOVES_DATA = /(?<!\bON\s+)\b(DROP(?!\s+(INDEX|TRIGGER|VIEW)\b)|DELETE|TRUNCATE)\b/i
const TEST = /^(func Test\w+|\s*test\()/gm

const DECISIONS = [
  {
    files: /^(rules\/|\.claude\/(?!skills\/verify\/features\/)|\.githooks\/|Makefile$|AGENTS\.md$)/,
    what: 'The rules that protect this app change',
  },
  { files: /^docs\/plans\//, what: 'A plan is new or changes' },
  {
    files: /^internal\/adapter\/sqlite\/migrations\//,
    what: 'What the app stores changes',
  },
  {
    files: /^go\.mod$/,
    what: OUTSIDE_CODE,
  },
  {
    files: /^web\/e2e\/pictures\//,
    what: 'The look of the app changes. Compare the pictures',
  },
  {
    files: /^(Dockerfile$|deploy\/)/,
    what: 'The way the app runs on the server changes',
  },
]

function isTestFile(name) {
  return /_test\.go$|^web\/(e2e|tests)\/.*\.ts$|^rules\/.*\.test\.mjs$/.test(name)
}

function countTests(names, read) {
  return names.reduce((count, name) => count + (read(name)?.match(TEST)?.length ?? 0), 0)
}

function removesData(text) {
  const [change = ''] = (text ?? '').split('-- +goose Down')
  return REMOVES_DATA.test(change)
}

function packagesIn(text) {
  const { dependencies, devDependencies } = JSON.parse(text ?? '{}')
  return JSON.stringify({ dependencies, devDependencies })
}

export function decisionsForOwner(root, base) {
  if (!base) return []
  const changed = changedFiles(root, base)
  const contentOf = (name) => (existsSync(join(root, name)) ? readFileSync(join(root, name), 'utf8') : null)
  const decisions = DECISIONS.map(({ files, what }) => ({
    what,
    files: changed.filter((name) => files.test(name)),
  }))
  if (changed.includes(PACKAGES)) {
    const usesOthers = packagesIn(contentOf(PACKAGES)) !== packagesIn(readAtBase(root, base, PACKAGES))
    if (usesOthers) decisions.find(({ what }) => what === OUTSIDE_CODE).files.push(PACKAGES)
  }
  const removing = changed.filter((name) => /^internal\/.*\.sql$/.test(name) && removesData(contentOf(name)))
  decisions.push({
    what: 'DATA IS DELETED when this version starts, and it does not come back',
    files: removing,
  })

  const testFiles = changed.filter(isTestFile)
  const before = countTests(testFiles, (name) => readAtBase(root, base, name))
  const after = countTests(testFiles, (name) => contentOf(name))
  if (after < before) {
    decisions.push({
      what: `There are ${before - after} fewer tests than before`,
      files: testFiles,
    })
  }

  return decisions.filter((decision) => decision.files.length > 0)
}
