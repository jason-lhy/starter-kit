import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { changedFiles, findBase, readProject, savedVersion } from './project.mjs'
import { drawProofPage } from './proof-page.mjs'
import { featuresToProve, linkToProof, PROOF_FOLDER, proofOf } from './proof.mjs'

const root = resolve(import.meta.dirname, '..')
const folder = join(root, PROOF_FOLDER)
const base = findBase(root)
const isComplete = process.argv.includes('--all')
const version = isComplete ? null : savedVersion(root, base)
const changed = isComplete || !base ? null : changedFiles(root, base)
const features = featuresToProve(readProject(root), changed)

function save(proven) {
  writeFileSync(join(folder, 'proofs.json'), JSON.stringify({ version, features: proven }))
}

rmSync(folder, { recursive: true, force: true })
if (features.length === 0) {
  mkdirSync(folder)
  save([])
  console.log('No feature changed, so there is nothing to record.')
  process.exit()
}

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const titles = features.flatMap(({ promises }) => promises).map(escape)
const specs = features.map(({ test }) => test.replace(/^web\//, ''))
const run = ['--prefix', 'web', 'run', '--silent', 'proof', '--', ...specs, '--grep', `(${titles.join('|')})$`]
const { status } = spawnSync('npm', run, { cwd: root, stdio: 'inherit' })
const reportFile = join(folder, 'report.json')
if (!existsSync(reportFile)) {
  console.error('The recording did not start.')
  process.exit(1)
}

const report = JSON.parse(readFileSync(reportFile, 'utf8'))
const proven = features.map((feature) => ({ name: feature.feature, proofs: proofOf(feature, report) }))
save(proven)
const app = JSON.parse(readFileSync(join(root, 'app.config.json'), 'utf8'))
writeFileSync(join(folder, 'index.html'), drawProofPage({ app, features: proven, folder, recordedAt: new Date() }))
console.log(`\nWatch what the features do: ${linkToProof(root)}`)
const open = proven.flatMap(({ proofs }) => proofs).filter(({ isProven }) => !isProven)
for (const { promise } of open) console.error(`Not proven: ${promise}`)
process.exitCode = status === 0 && open.length === 0 ? 0 : 1
