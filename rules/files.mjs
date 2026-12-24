import { existsSync } from 'node:fs'
import { basename, join } from 'node:path'
import { browserTestOf, featuresIn, planProblems, unprovenPromises } from './plans.mjs'
import { git, lineOf } from './project.mjs'

const VAGUE_FILE =
  /^(utils?|helpers?|common|misc|manager|temp|tmp|new|old|stuff)(\.|$)|(Utils?|Helpers?|Manager|\d)\.(go|tsx?|mjs)$/i
const CODE = /\.(go|tsx?|mjs|sql|css)$/
const SECRETS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bgh[pousr]_[A-Za-z0-9]{36}\b/,
  /\bgithub_pat_\w{60,}/,
  /\bGOCSPX-[\w-]{20,}/,
  /\bsk-(ant-|proj-)?[\w-]{32,}/,
  /\bxox[abprs]-[\w-]{20,}/,
  /\bAIza[\w-]{35}\b/,
]
const MAP = '.claude/skills/verify/features'
const MAP_HEADINGS = ['Sub-features', 'How to get to it (user POV)', 'Driving it with Playwright', 'Gotchas']
const HOOK = '.claude/hooks/pstack.mjs'
const PROTOTYPE = 'web/prototype'

function checkNames({ files }) {
  return files
    .filter((name) => CODE.test(name) && VAGUE_FILE.test(basename(name)) && !name.includes('/migrations/'))
    .map((name) => `${name}:1: name the file after what is in it. This name fits anything`)
}

function checkSecrets({ files, read }) {
  const environment = files.filter((name) => /(^|\/)\.env$/.test(name))
  const found = files
    .filter((name) => !/\.(png|woff2|ico)$/.test(name))
    .flatMap((name) => {
      const text = read(name)
      const match = SECRETS.map((secret) => secret.exec(text)).find(Boolean)
      return match
        ? [`${name}:${lineOf(text, match.index)}: this looks like a password or key. Remove it and replace the key`]
        : []
    })
  return [...environment.map((name) => `${name}:1: this file holds passwords and must not be committed`), ...found]
}

function checkUnfinished({ files, read }) {
  return files
    .filter((name) => CODE.test(name) && !name.startsWith('rules/'))
    .flatMap((name) => {
      const match = /\b(TODO|FIXME|XXX|HACK)\b/.exec(read(name))
      return match
        ? [`${name}:${lineOf(read(name), match.index)}: finish it now, or tell the owner that it is missing`]
        : []
    })
}

function checkBrowserTests({ files, read }) {
  return files
    .filter((name) => /^web\/(e2e|tests)\/.*\.ts$/.test(name))
    .flatMap((name) => {
      const text = read(name)
      const skipped = /\b(test|describe)\.(skip|only|fixme|fail)\b/.exec(text)
      const waits = /\bwaitForTimeout\b|\bsetTimeout\(/.exec(text)
      return [
        skipped &&
          `${name}:${lineOf(text, skipped.index)}: every test runs, always. Repair it, or ask the owner to delete it`,
        waits && `${name}:${lineOf(text, waits.index)}: do not wait for a fixed time. Wait for what the person sees`,
      ].filter(Boolean)
    })
}

function mapProblems({ files, read }, feature) {
  const page = `${MAP}/${feature}.md`
  if (!files.includes(page)) {
    return [`${page}:1: missing. When the feature is done, write its page as the skill \`verify\` says`]
  }
  const lines = read(page).split('\n')
  const missing = MAP_HEADINGS.filter((heading) => !lines.includes(`## ${heading}`)).map(
    (heading) => `${page}:1: "## ${heading}" is missing`,
  )
  const isListed = files.includes(`${MAP}/README.md`) && read(`${MAP}/README.md`).includes(`(./${feature}.md)`)
  return isListed ? missing : [...missing, `${MAP}/README.md:1: add a line with a link to ./${feature}.md`]
}

function checkFeatures(project) {
  const { root, files, read } = project
  return featuresIn(files).flatMap((feature) => {
    const needed = [
      [`web/src/features/${feature}/index.ts`, 'says what the app may use from the feature'],
      [browserTestOf(feature), 'does in a browser what a person does'],
      [`internal/adapter/http/${feature}_test.go`, 'proves who may do what'],
    ]
    const missing = needed
      .filter(([name]) => !files.includes(name))
      .map(([name, purpose]) => `${name}:1: missing. It ${purpose}`)
    return [
      ...missing,
      ...planProblems(root, read, feature),
      ...unprovenPromises(project, feature),
      ...mapProblems(project, feature),
    ]
  })
}

function checkWords({ files, read }) {
  const words = 'docs/words.md'
  if (!files.includes(words)) return [`${words}:1: missing. It has one plain sentence for each thing in the app`]
  const text = read(words)
  const tables = read('rules/tables.txt')
    .trim()
    .split('\n')
    .map((line) => line.split(' ')[0])
  return tables
    .filter((table) => !text.includes(`\`${table}\``))
    .map(
      (table) => `${words}:1: add a line for \`${table}\`: the one word for it, and what it is in one plain sentence`,
    )
}

function checkMigrations({ root, files, read }, base) {
  if (!base) return []
  const folder = 'internal/adapter/sqlite/migrations/'
  const old = git(root, 'ls-tree', '-r', '--name-only', base, folder).split('\n').filter(Boolean)
  return old
    .filter((name) => !files.includes(name) || read(name) !== git(root, 'show', `${base}:${name}`))
    .map(
      (name) =>
        `${name}:1: databases in use have run this file already. Put it back, and add a new file for the change`,
    )
}

function checkPstack({ files, read }) {
  if (!files.includes('.claude/settings.json')) return ['.claude/settings.json:1: missing. It switches pstack on']
  const settings = JSON.parse(read('.claude/settings.json'))
  const runsHook = (event) =>
    settings.hooks?.[event]?.some((entry) =>
      entry.hooks.some((hook) => hook.args?.some((argument) => argument.endsWith(HOOK))),
    )
  const blocks = settings.hooks?.PreToolUse?.some((entry) => entry.hooks.some((hook) => hook.onFailure === 'block'))
  const isOn =
    settings.enabledPlugins?.['pstack@cursor-plugins'] === true &&
    settings.extraKnownMarketplaces?.['cursor-plugins']?.source?.repo === 'cursor/plugins' &&
    ['SessionStart', 'PostToolUse', 'PreToolUse'].every(runsHook) &&
    blocks &&
    files.includes(HOOK)
  return isOn ? [] : ['.claude/settings.json:1: pstack must stay on, with its three hooks']
}

function checkPrototype({ root }) {
  return existsSync(join(root, PROTOTYPE))
    ? [`${PROTOTYPE}:1: only a look for the owner. Write their choice into the plan, then delete this folder`]
    : []
}

export function checkFiles(project, base) {
  return [
    ...checkNames(project),
    ...checkSecrets(project),
    ...checkUnfinished(project),
    ...checkBrowserTests(project),
    ...checkFeatures(project),
    ...checkWords(project),
    ...checkMigrations(project, base),
    ...checkPstack(project),
    ...checkPrototype(project),
  ]
}
