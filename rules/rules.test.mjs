import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, describe, test } from 'node:test'
import { checkCommentsIn } from './comments.mjs'
import { whyCorrectIsDue } from './correct-due.mjs'
import { checkFiles } from './files.mjs'
import { decisionsForOwner } from './owner.mjs'
import { findBase, git, readProject } from './project.mjs'
import { featuresToProve, proofOf } from './proof.mjs'
import { checkWeb, checkWebFile } from './web.mjs'

const folders = []
after(() => folders.forEach((folder) => rmSync(folder, { recursive: true })))

function newProject(files) {
  const root = mkdtempSync(join(tmpdir(), 'rules-'))
  folders.push(root)
  git(root, 'init', '--initial-branch=main')
  write(root, files)
  return root
}

function write(root, files) {
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true })
    writeFileSync(join(root, name), content)
  }
}

function commit(root, date = '2026-01-01T00:00:00Z') {
  git(root, 'add', '--all')
  const env = { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date }
  const who = ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false']
  execFileSync('git', [...who, 'commit', '--allow-empty', '-qm', 'change'], { cwd: root, env })
}

function assertFound(problems, expected) {
  assert.ok(
    problems.some((problem) => problem.includes(expected)),
    `expected "${expected}" in:\n${problems.join('\n')}`,
  )
}

const PAGE = 'web/src/features/orders/OrdersPage.tsx'
const PART = 'web/src/ds/Card.tsx'

describe('mistakes in the web code are refused', () => {
  const mistakes = {
    'a button of its own': [PAGE, 'const a = <button>Go</button>', '<button> belongs in web/src/ds'],
    'a clickable block': [PAGE, 'const a = <div onClick={go}>x</div>', '<div> belongs in web/src/ds'],
    'a style in a page': [PAGE, "import * as stylex from '@stylexjs/stylex'", 'styles belong in web/src/ds'],
    'a page of another site': [PART, 'const a = <iframe src="x" />', 'no page of another site'],
    'a colour by hand': [PART, "const a = { color: 'red' }", 'take the value from theme.stylex.ts'],
    'a text size by hand': [PART, "const a = { fontSize: { default: '13px' } }", 'take the value from theme.stylex.ts'],
    'a layer by hand': [PART, 'const a = { zIndex: 999 }', 'take the value from theme.stylex.ts'],
    'a feature that uses another': [PAGE, "import { a } from '../notes'", 'features do not use each other'],
    'an import from inside a layer': [PAGE, "import { a } from '../../ds/Button'", 'import from web/src/ds'],
    'a lower layer that uses a higher one': [PART, "import { a } from '../api'", 'ds cannot use api'],
    'a request in a page': [PAGE, "fetch('/api/orders')", 'fetch: use useLoad or change'],
    'text as HTML': [PAGE, 'const a = <Text dangerouslySetInnerHTML={b} />', 'must never become HTML'],
    'HTML set by hand': [PART, 'node.innerHTML = text', 'must never become HTML'],
    'an effect': [PAGE, 'useEffect(() => load())', 'useEffect: compute it'],
    'storage in a page': [PAGE, "localStorage.setItem('a', b)", 'localStorage: use web/src/platform'],
    'a message to developers': [PAGE, 'console.log(order)', 'console: let the error through'],
    'an unknown type': [PAGE, 'const a = b as any', 'any: say what it is'],
    'a failed list shown as empty': [PAGE, 'const a = orders.data ?? []', 'show the list with LoadedContent'],
    'a button that says nothing': [PAGE, 'const a = <Button>OK</Button>', '"OK" does not say what happens'],
    'a form that says nothing': [PAGE, 'const a = <Form sendLabel="Submit" />', '"Submit" does not say'],
    'a long function': [PAGE, `function f() {\n${'g()\n'.repeat(60)}}`, 'f has 62 lines, at most 60'],
    'many parameters': [PAGE, 'function f(a, b, c, d) {}', 'f takes 4 values'],
    'many ways through': [PAGE, `function f() {\n${'if (a && b) g()\n'.repeat(13)}}`, 'f has 27 ways'],
    'a long file': [PAGE, 'g()\n'.repeat(501), 'longer than 500 lines'],
  }
  for (const [name, [file, code, expected]] of Object.entries(mistakes)) {
    test(name, () => assertFound(checkWebFile(file, code), expected))
  }

  test('a component that the gallery does not show', () => {
    const files = {
      'web/src/ds/index.ts': "export { Card } from './Card'\n",
      'web/src/app/Gallery.tsx': 'export const Gallery = () => null\n',
    }
    const problems = checkWeb({ files: Object.keys(files), read: (name) => files[name] })
    assertFound(problems, 'show Card here')
  })

  test('good code is accepted', () => {
    const code = `import { useState } from 'react'
import { Button, Page } from '../../ds'
export function OrdersPage() {
  const [isOpen, setIsOpen] = useState(false)
  return <Page title="Orders"><Button onPress={() => setIsOpen(!isOpen)}>New order</Button></Page>
}`
    assert.deepEqual(checkWebFile(PAGE, code), [])
  })
})

describe('comments are refused', () => {
  const refused = {
    'web/src/app/App.tsx': 'const a = 1 // one',
    'web/src/app/Other.tsx': 'const a = <Page>{/* later */}</Page>',
    'web/src/ds/Card.tsx': '/** one\ntwo\nthree\nfour */\nexport const a = 1',
    'web/src/ds/Part.tsx': '/** hidden */\nconst a = 1',
    'web/src/base.css': 'a { } /* why */',
    'internal/application/a.go': 'package application\n\n// F does it.\nfunc F() {}',
    'internal/domain/a.go': 'package domain\n\n// f does it.\nfunc f() {}',
    'internal/adapter/sqlite/migrations/0001_a.sql': '-- the table\nCREATE TABLE a (b);',
    'deploy/docker-compose.yml': 'services: # all of them\n  # the app\n  app:',
    Makefile: '# build\nbuild:',
  }
  for (const [name, text] of Object.entries(refused)) {
    test(name, () => assertFound(checkCommentsIn(name, text), 'no comments here'))
  }

  test('a comment that switches off a check, wherever it is', () => {
    assertFound(
      checkCommentsIn('internal/domain/a.go', 'package a\n\nvar A = 1 //nolint:all https://a.b'),
      'switches a check off',
    )
    assertFound(checkCommentsIn('web/src/ds/a.ts', '// @ts-ignore\nexport const a = 1'), 'switches a check off')
  })

  test('what a tool or a reader outside needs is accepted', () => {
    const accepted = {
      'web/embed.go': 'package web\n\n//go:embed all:dist\nvar built embed.FS\nvar a = "http://b" + `// c`',
      'internal/domain/a.go': 'package domain\n\n// Order is what a customer wants.\ntype Order struct{}',
      'web/src/ds/Card.tsx': '/** A block of a page. */\nexport const a = <a href="https://b">// text</a>',
      'web/src/api/a.ts': '// https://example.com/why\nconst a = /\\/\\/ x/',
      'internal/adapter/sqlite/migrations/0001_a.sql': '-- +goose Up\nCREATE TABLE a (b);',
    }
    for (const [name, text] of Object.entries(accepted)) assert.deepEqual(checkCommentsIn(name, text), [], name)
  })
})

const MIGRATION = 'internal/adapter/sqlite/migrations/0001_orders.sql'
const PLAN = `## What you will see\na\n## Who can see it\nb\n## What is stored\nc
## What cannot be undone\nd\n## What we leave out\ne\n## How we will know it works\n- Ana pays an order.\n- Ana's order is gone\n`
const SPEC = `test('Ana pays an order', b)\ntest("Ana's order is gone", d)\n`
const MAP_PAGE = `# Orders\n\n## Sub-features\n\n## How to get to it (user POV)\n
## Driving it with Playwright\n\n## Gotchas\n`
const GOOD_FILES = {
  'rules/tables.txt': 'orders space\n',
  'docs/words.md': '| order | `orders` | What a customer wants. |\n',
  'docs/plans/orders.md': PLAN,
  '.claude/skills/verify/features/README.md': '- [Orders](./orders.md)\n',
  '.claude/skills/verify/features/orders.md': MAP_PAGE,
  'web/src/features/orders/index.ts': '',
  'web/e2e/orders.spec.ts': SPEC,
  'internal/adapter/http/orders_test.go': 'func TestOrders(',
  [MIGRATION]: 'CREATE TABLE orders (id);\n',
}

describe('files', () => {
  const mistakes = {
    'a password': [{ 'web/src/a.ts': `const key = 'ghp_${'a'.repeat(36)}'` }, 'looks like a password'],
    'a file with passwords': [{ 'deploy/.env': 'A=1' }, 'must not be committed'],
    'a vague name': [{ 'web/src/api/utils.ts': '' }, 'name the file after what is in it'],
    'unfinished work': [{ 'web/src/a.ts': "const a = 'TODO'" }, 'finish it now'],
    'a skipped browser test': [{ 'web/e2e/orders.spec.ts': "test.skip('a', b)" }, 'every test runs'],
    'a test that waits': [
      { 'web/e2e/orders.spec.ts': 'await page.waitForTimeout(500)' },
      'do not wait for a fixed time',
    ],
    'a plan with an empty part': [
      { 'docs/plans/orders.md': PLAN.replace('\nb', '\n') },
      '"Who can see it" is missing or empty',
    ],
    'a plan without a list of promises': [
      { 'docs/plans/orders.md': PLAN.replace("- Ana pays an order.\n- Ana's order is gone", 'It works.') },
      'write each promise as a line of its own',
    ],
    'a promise without a test': [
      { 'web/e2e/orders.spec.ts': SPEC.replace('pays', 'sees') },
      'nothing proves "Ana pays an order"',
    ],
    'a page of the map with a missing part': [
      { '.claude/skills/verify/features/orders.md': MAP_PAGE.replace('## Gotchas', '') },
      '"## Gotchas" is missing',
    ],
    'a page that the map does not list': [
      { '.claude/skills/verify/features/README.md': '' },
      'add a line with a link to ./orders.md',
    ],
    'a table without a word': [{ 'rules/tables.txt': 'orders space\nbills space\n' }, 'add a line for `bills`'],
    'a changed migration': [
      { [MIGRATION]: 'CREATE TABLE orders (id, name);\n' },
      'databases in use have run this file',
    ],
    'a prototype that is still there, also when git ignores it': [
      { '.gitignore': '/web/prototype/\n', 'web/prototype/index.html': '' },
      'only a look for the owner',
    ],
    'pstack switched off': [{ '.claude/settings.json': '{}' }, 'pstack must stay on'],
  }
  for (const [name, [files, expected]] of Object.entries(mistakes)) {
    test(`${name} is refused`, () => {
      const root = newProject(GOOD_FILES)
      commit(root)
      write(root, files)
      assertFound(checkFiles(readProject(root), findBase(root)), expected)
    })
  }

  const needed = [
    'docs/plans/orders.md',
    'web/e2e/orders.spec.ts',
    'internal/adapter/http/orders_test.go',
    '.claude/skills/verify/features/orders.md',
  ]
  for (const missing of needed) {
    test(`a feature without ${missing} is refused`, () => {
      const { [missing]: _, ...files } = GOOD_FILES
      assertFound(checkFiles(readProject(newProject(files)), null), missing)
    })
  }

  test('a complete feature is accepted', () => {
    const problems = checkFiles(readProject(newProject(GOOD_FILES)), null)
    assert.deepEqual(problems, ['.claude/settings.json:1: missing. It switches pstack on'])
  })
})

describe('the owner is asked', () => {
  const questions = {
    'about a changed rule': [{ 'rules/tables.txt': 'orders people\n' }, 'The rules that protect this app change'],
    'about new code from outside': [{ 'go.mod': 'module app\n' }, 'The app uses other code from outside'],
    'about a new web package': [
      { 'web/package.json': '{ "dependencies": { "a": "1.0.0" } }' },
      'The app uses other code from outside',
    ],
    'about deleted data': [
      { 'internal/adapter/sqlite/migrations/0002_a.sql': 'DROP TABLE orders;' },
      'DATA IS DELETED',
    ],
    'about fewer tests': [
      { 'web/e2e/orders.spec.ts': "test('Ana pays an order', b)\n" },
      'There are 1 fewer tests than before',
    ],
    'about the look': [{ 'web/e2e/pictures/linux/a.png': 'x' }, 'The look of the app changes'],
  }
  for (const [name, [files, expected]] of Object.entries(questions)) {
    test(name, () => {
      const root = newProject(GOOD_FILES)
      commit(root)
      write(root, files)
      const asked = decisionsForOwner(root, findBase(root)).map(({ what }) => what)
      assertFound(asked, expected)
    })
  }

  test('not about ordinary work', () => {
    const root = newProject(GOOD_FILES)
    commit(root)
    write(root, {
      'web/src/a.ts': 'x',
      'web/package.json': '{ "scripts": { "a": "b" } }',
      'internal/adapter/sqlite/migrations/0002_a.sql':
        '-- +goose Up\nCREATE TABLE a (b REFERENCES c ON DELETE CASCADE);\n-- +goose Down\nDROP TABLE a;',
    })
    const asked = decisionsForOwner(root, findBase(root)).map(({ what }) => what)
    assert.deepEqual(asked, ['What the app stores changes'])
  })
})

describe('the proof of a feature', () => {
  const recording = (root) => {
    write(root, { 'proof/a.png': 'x', 'proof/a.webm': 'x' })
    return [
      { name: 'Ana', contentType: 'image/png', path: join(root, 'proof/a.png') },
      { name: 'Ana', contentType: 'video/webm', path: join(root, 'proof/a.webm') },
    ]
  }
  const reportOf = (title, ok, attachments) => ({
    suites: [{ file: 'orders.spec.ts', specs: [{ title, ok, tests: [{ results: [{ attachments }] }] }] }],
  })
  const feature = { test: 'web/e2e/orders.spec.ts', promises: ['Ana pays an order'] }
  const isProven = (report) => proofOf(feature, report)[0].isProven

  test('is a passed test with a picture and a recording', () => {
    const files = recording(newProject({}))
    assert.equal(isProven(reportOf('Ana pays an order', true, files)), true)
    assert.equal(isProven(reportOf('Ana pays an order', false, files)), false)
    assert.equal(isProven(reportOf('Ana sees an order', true, files)), false)
    assert.equal(isProven(reportOf('Ana pays an order', true, files.slice(0, 1))), false)
    assert.equal(isProven(reportOf('Ana pays an order', true, files.slice(1))), false)
  })

  const changes = {
    'internal/application/order_service.go': 1,
    'internal/adapter/sqlite/migrations/0003_orders.sql': 1,
    'web/src/features/orders/OrderPage.tsx': 1,
    'docs/plans/orders.md': 1,
    'internal/domain/space.go': 0,
    'web/src/features/borders/BorderPage.tsx': 0,
  }
  for (const [name, recorded] of Object.entries(changes)) {
    test(`is ${recorded ? '' : 'not '}recorded again after a change of ${name}`, () => {
      const project = readProject(newProject(GOOD_FILES))
      assert.equal(featuresToProve(project, [name]).length, recorded)
    })
  }
})

describe('/correct is due', () => {
  const START = '2026-01-01T00:00:00Z'
  const later = (days) => Date.parse(START) + days * 86_400_000
  const cases = [
    { name: 'not after 9 changes', changes: 9, days: 1, isDue: false },
    { name: 'after 10 changes', changes: 10, days: 1, isDue: true },
    { name: 'not with a change after 13 days', changes: 1, days: 13, isDue: false },
    { name: 'with a change after 14 days', changes: 1, days: 14, isDue: true },
    { name: 'not without a change', changes: 0, days: 30, isDue: false },
  ]
  for (const { name, changes, days, isDue } of cases) {
    test(name, () => {
      const root = newProject({ 'rules/corrections.json': '{ "readUpTo": null }' })
      commit(root, START)
      for (let change = 0; change < changes; change += 1) commit(root, START)
      assert.equal(whyCorrectIsDue(root, later(days)) !== null, isDue)
    })
  }
})
