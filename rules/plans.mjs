import { existsSync } from 'node:fs'
import { join } from 'node:path'

const PROMISES = 'How we will know it works'
const PLAN_HEADINGS = [
  'What you will see',
  'Who can see it',
  'What is stored',
  'What cannot be undone',
  'What we leave out',
  PROMISES,
]
const TEST_TITLE = /^\s*test\(\s*(['"`])((?:\\.|(?!\1).)+)\1/gm

const planOf = (feature) => `docs/plans/${feature}.md`
export const browserTestOf = (feature) => `web/e2e/${feature}.spec.ts`

function contentUnder(heading, plan) {
  const [, content = ''] = plan.split(new RegExp(`^## ${heading}\\s*$`, 'm'))
  return content.split(/^## /m)[0].trim()
}

function promisesIn(plan) {
  return [...contentUnder(PROMISES, plan).matchAll(/^- (.+)$/gm)].map(([, promise]) =>
    promise.trim().replace(/\.$/, ''),
  )
}

export function featuresIn(files) {
  return [...new Set(files.map((name) => /^web\/src\/features\/([^/.]+)\//.exec(name)?.[1]).filter(Boolean))]
}

export function promisesOf(project, feature) {
  return project.files.includes(planOf(feature)) ? promisesIn(project.read(planOf(feature))) : []
}

export function planProblems(root, read, feature) {
  const plan = planOf(feature)
  if (!existsSync(join(root, plan))) return [`${plan}:1: write the plan with the owner before building "${feature}"`]
  const text = read(plan)
  const missing = PLAN_HEADINGS.filter((heading) => !contentUnder(heading, text)).map(
    (heading) => `${plan}:1: "${heading}" is missing or empty`,
  )
  if (missing.length > 0 || promisesIn(text).length > 0) return missing
  return [`${plan}:1: under "${PROMISES}", write each promise as a line of its own that starts with "- "`]
}

export function unprovenPromises(project, feature) {
  const file = browserTestOf(feature)
  if (!project.files.includes(file)) return []
  const titles = new Set([...project.read(file).matchAll(TEST_TITLE)].map((match) => match[2].replace(/\\(.)/g, '$1')))
  return promisesOf(project, feature)
    .filter((promise) => !titles.has(promise))
    .map((promise) => `${planOf(feature)}:1: nothing proves "${promise}". Add a test with exactly this name to ${file}`)
}
