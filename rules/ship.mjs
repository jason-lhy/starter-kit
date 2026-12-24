import { spawn } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { checkComments } from './comments.mjs'
import { whyCorrectIsDue } from './correct-due.mjs'
import { checkFiles } from './files.mjs'
import { openDecisions } from './owner.mjs'
import { findBase, git, readProject } from './project.mjs'
import { HEAVY_STEPS, QUICK_STEPS, QUICK_STEPS_AT_ONCE } from './steps.mjs'
import { checkWeb } from './web.mjs'

const root = resolve(import.meta.dirname, '..')
const base = findBase(root)
const LONGEST_REPORT = 60

function runStep({ title, command, failsWhenItPrints = false }) {
  return new Promise((done) => {
    const child = spawn('sh', ['-c', command], {
      cwd: root,
      env: { ...process.env, NO_COLOR: '1' },
    })
    const output = []
    child.stdout.on('data', (part) => output.push(part))
    child.stderr.on('data', (part) => output.push(part))
    child.on('error', (error) => done({ title, problems: [error.message] }))
    child.on('close', (code) => {
      const text = Buffer.concat(output).toString().trim()
      const isFine = code === 0 && !(failsWhenItPrints && text)
      done({
        title,
        problems: isFine ? [] : [shorten(text || `ended with ${code}`)],
      })
    })
  })
}

function shorten(text) {
  const lines = text.split('\n')
  return lines.length <= LONGEST_REPORT ? text : ['...', ...lines.slice(-LONGEST_REPORT)].join('\n')
}

function readRules() {
  const project = readProject(root)
  const results = [
    {
      title: 'The files are where they belong',
      problems: checkFiles(project, base),
    },
    { title: 'The web code keeps to the rules', problems: checkWeb(project) },
    {
      title: 'The code explains itself without comments',
      problems: checkComments(project),
    },
    {
      title: 'The owner said yes to what only the owner decides',
      problems: openDecisions(root, base).map(describe),
    },
  ]
  const isDue = addsFeature() && whyCorrectIsDue(root)
  return [
    ...results,
    {
      title: 'The kit learned from earlier mistakes',
      problems: isDue ? [isDue] : [],
    },
  ]
}

function describe({ what, files }) {
  return `${what}:\n${files.map((name) => `  ${name}`).join('\n')}\nThe owner runs: make approve`
}

function addsFeature() {
  if (!base) return false
  const features = (names) =>
    new Set(names.map((name) => /^web\/src\/features\/([^/.]+)\//.exec(name)?.[1]).filter(Boolean))
  const before = features(git(root, 'ls-tree', '-r', '--name-only', base).split('\n'))
  return [...features(readProject(root).files)].some((feature) => !before.has(feature))
}

async function runSteps(steps, atOnce) {
  const waiting = [...steps]
  const results = []
  const work = async () => {
    for (let step = waiting.shift(); step; step = waiting.shift()) results.push(show(await runStep(step)))
  }
  await Promise.all(Array.from({ length: atOnce }, work))
  return results
}

function show(result) {
  console.log(`${result.problems.length === 0 ? 'ok     ' : 'PROBLEM'} ${result.title}`)
  return result
}

function versionThatIsChecked() {
  const isSaved = git(root, 'status', '--porcelain').trim() === ''
  return isSaved && base ? `${git(root, 'rev-parse', 'HEAD^{tree}').trim()} ${base}` : null
}

const markFile = resolve(root, git(root, 'rev-parse', '--git-dir').trim(), 'safe-to-ship')
const version = versionThatIsChecked()
if (process.argv.includes('--unless-checked') && version && existsSync(markFile)) {
  if (readFileSync(markFile, 'utf8') === version) {
    console.log('SAFE TO SHIP (checked before)')
    process.exit()
  }
}

const results = [
  ...readRules().map(show),
  ...(await runSteps(QUICK_STEPS, QUICK_STEPS_AT_ONCE)),
  ...(await runSteps(HEAVY_STEPS, 1)),
]
const failed = results.filter(({ problems }) => problems.length > 0)
failed.forEach(({ title, problems }, index) =>
  console.log(`\n${index + 1}. NOT TRUE: ${title}\n${problems.join('\n')}`),
)

if (failed.length === 0) {
  console.log('\nSAFE TO SHIP')
  if (version && version === versionThatIsChecked()) writeFileSync(markFile, version)
} else {
  console.log(`\nNOT SAFE TO SHIP: ${failed.length} of ${results.length} checks failed`)
  process.exitCode = 1
}
console.log('No check can tell whether this is what you wanted. Try it: make dev')
