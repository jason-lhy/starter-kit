import assert from 'node:assert/strict'
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { afterEach, beforeEach, describe, test } from 'node:test'
import { sendForReview } from './review.mjs'

const SITE = `#!/usr/bin/env node
const { appendFileSync, existsSync, readFileSync } = require('node:fs')
const args = process.argv.slice(2)
const input = args.includes('--input') ? JSON.parse(readFileSync(0, 'utf8')) : null
const bodyFile = args[args.indexOf('--body-file') + 1]
const body = args.includes('--body-file') ? readFileSync(bodyFile, 'utf8') : null
const files = args.flatMap((arg, i) => (args[i - 1] === '--attach' ? [arg] : arg.startsWith('file=@') ? [arg.slice(6)] : []))
if (!files.every(existsSync)) process.exit(1)
appendFileSync('calls.jsonl', JSON.stringify({ args, input, body, files }) + '\\n')
const open = existsSync('open.json') ? readFileSync('open.json', 'utf8') : '[]'
if (args[1] === 'list' || args[1].includes('?')) console.log(open)
else if (args.includes('--form')) console.log(JSON.stringify({ url: '/uploads/1/' + files[0].split('/').at(-1) }))
else if (input) console.log(JSON.stringify({ web_url: 'https://gitlab.example.com/1' }))
else console.log('https://github.com/me/app/pull/1')
`
const path = process.env.PATH
let root

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'review-'))
  mkdirSync(join(root, 'proof'))
  for (const name of ['gh', 'glab']) {
    writeFileSync(join(root, name), SITE)
    chmodSync(join(root, name), 0o755)
  }
  process.env.PATH = `${root}${delimiter}${path}`
})
afterEach(() => {
  process.env.PATH = path
  rmSync(root, { recursive: true })
})

function changeWith(remote, people = ['Ana']) {
  const save = (who, type) => {
    const file = join(root, 'proof', `${who}.${type}`)
    writeFileSync(file, 'x')
    return { who, path: file }
  }
  const proof = {
    promise: 'Ana pays an order',
    isProven: true,
    pictures: people.map((who) => save(who, 'png')),
    videos: people.map((who) => save(who, 'webm')),
  }
  const features = [{ name: 'orders', proofs: [proof] }]
  const decisions = [{ what: 'What the app stores changes', files: ['0003_orders.sql'] }]
  return {
    root,
    remote,
    branch: 'pay',
    target: 'main',
    title: 'Pay',
    summary: 'Orders can be paid',
    decisions,
    features,
  }
}

const lastCall = () => JSON.parse(readFileSync(join(root, 'calls.jsonl'), 'utf8').trim().split('\n').at(-1))
const GITHUB = 'git@github.com:me/app.git'
const GITLAB = 'https://gitlab.example.com/me/app.git'

describe('a change that is sent for review', () => {
  test('has its picture and recording on GitHub', () => {
    assert.equal(sendForReview(changeWith(GITHUB)), 'https://github.com/me/app/pull/1')
    const { args, body, files } = lastCall()
    assert.deepEqual(args.slice(0, 2), ['pr', 'create'])
    assert.deepEqual(files, [join(root, 'proof/Ana.png'), join(root, 'proof/Ana.webm')])
    for (const text of [
      'Orders can be paid',
      'What the app stores changes',
      'Passed: Ana pays an order',
      '(./Ana.png)',
      '(./Ana.webm)',
    ])
      assert.ok(body.includes(text), text)
  })

  test('has its picture and recording on GitLab', () => {
    assert.equal(sendForReview(changeWith(GITLAB)), 'https://gitlab.example.com/1')
    const { input } = lastCall()
    assert.equal(input.source_branch, 'pay')
    for (const text of ['Orders can be paid', '(/uploads/1/Ana.png)', '(/uploads/1/Ana.webm)'])
      assert.ok(input.description.includes(text), text)
  })

  test('gets new proof and keeps what a person wrote', () => {
    sendForReview(changeWith(GITHUB))
    const written = `Please look at the colours.\n\n${lastCall().body}\nThank you.`
    writeFileSync(join(root, 'open.json'), JSON.stringify([{ number: 7, body: written, iid: 7, description: written }]))
    sendForReview(changeWith(GITHUB, ['Ben']))
    const onGitHub = lastCall()
    assert.deepEqual(onGitHub.args.slice(0, 3), ['pr', 'edit', '7'])
    sendForReview(changeWith(GITLAB, ['Ben']))
    for (const text of [onGitHub.body, lastCall().input.description]) {
      assert.match(text, /^Please look at the colours\.[^]*Ben\.png[^]*Thank you\.\s*$/)
      assert.ok(!text.includes('Ana.png'))
    }
  })

  test('leaves out recordings before pictures when there are too many files', () => {
    const people = Array.from({ length: 30 }, (_, index) => `Person${index}`)
    sendForReview(changeWith(GITHUB, people))
    const { body, files } = lastCall()
    assert.equal(files.length, 50)
    assert.equal(files.filter((file) => file.endsWith('.png')).length, 30)
    assert.ok(body.includes('10 more recordings did not fit'))
    assert.equal(body.match(/\]\(\.\//g).length, 50)
  })

  test('says what to do when the tool is missing', () => {
    process.env.PATH = join(root, 'proof')
    assert.throws(() => sendForReview(changeWith(GITLAB)), /Install glab and sign in/)
  })
})
