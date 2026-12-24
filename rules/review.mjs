import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { PROOF_FOLDER } from './proof.mjs'

const START = '<!-- written by make pull-request -->'
const END = '<!-- end of what make pull-request writes -->'
const MOST_FILES = 50

function call(root, program, args, input) {
  try {
    return execFileSync(program, args, { cwd: root, encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'] })
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error(`Install ${program} and sign in with: ${program} auth login`)
    if (/unknown flag: --(attach|form)/.test(error.stderr)) throw new Error(`Update ${program}: it is too old.`)
    throw new Error(`${program} ${args.slice(0, 2).join(' ')}: ${error.stderr.trim()}`)
  }
}

function filesOf(features) {
  const proofs = features.flatMap((feature) => feature.proofs)
  const pictures = proofs.flatMap((proof) => proof.pictures)
  return [...pictures, ...proofs.flatMap((proof) => proof.videos)].map(({ path }) => path)
}

function describePerson({ who, path }, video, { isAttached, addressOf }) {
  const picture = isAttached(path) ? `${who} sees at the end:\n\n![${who} at the end](${addressOf(path)})\n` : ''
  if (!video || !isAttached(video.path)) return picture
  return `${picture}\n<details><summary>Watch what ${who} does</summary>\n\n![Recording](${addressOf(video.path)})\n\n</details>\n`
}

function describeDecisions(decisions) {
  if (decisions.length === 0) return 'Look at the proof below. If this is what you wanted, press **Merge**.\n'
  const points = decisions.map(({ what, files }) => {
    const names = files.map((name) => `- \`${name}\``).join('\n')
    return `**${what}**\n\n<details><summary>Files</summary>\n\n${names}\n\n</details>\n`
  })
  return `Look at the proof below. If this is what you wanted, press **Merge**. With it you also say yes to this:\n\n${points.join('\n')}`
}

function describeReview({ decisions, features }, attached, addressOf) {
  const place = { isAttached: (path) => attached.includes(path), addressOf }
  const parts = features.flatMap(({ name, proofs }) => [
    `### ${name[0].toUpperCase()}${name.slice(1)}\n`,
    ...proofs.map(({ promise, isProven, pictures, videos }) => {
      const people = pictures.map((picture, index) => describePerson(picture, videos[index], place))
      return `**${isProven ? 'Passed' : 'Not proven'}: ${promise}**\n\n${people.join('\n')}`
    }),
  ])
  const left = filesOf(features).length - attached.length
  if (features.length === 0) parts.push('No feature changed, so nothing was recorded.\n')
  if (left > 0) parts.push(`${left} more recordings did not fit. \`make proof\` makes them again.\n`)
  return `${START}
## You decide

${describeDecisions(decisions)}
If something is wrong, do not merge. Tell the agent, or write it below.

## Proof

Recorded by the computer, with made-up people and an empty app.

${parts.join('\n')}
${END}`
}

function replaceReview(description, review) {
  const start = description.indexOf(START)
  const end = description.indexOf(END)
  if (start < 0 || end < start) return `${description.trim()}\n\n${review}\n`
  return description.slice(0, start) + review + description.slice(end + END.length)
}

function sendToGitHub(change) {
  const { root, branch, target, title, summary, features } = change
  const folder = join(root, PROOF_FOLDER)
  const attached = filesOf(features).slice(0, MOST_FILES)
  const list = ['pr', 'list', '--head', branch, '--state', 'open', '--json', 'number,body']
  const [open] = JSON.parse(call(root, 'gh', list))
  const review = describeReview(change, attached, (path) => `./${relative(folder, path)}`)
  const body = join(folder, 'description.md')
  writeFileSync(body, replaceReview(open?.body ?? summary, review))
  const action = open
    ? ['pr', 'edit', String(open.number)]
    : ['pr', 'create', '--head', branch, '--base', target, '--title', title]
  const files = attached.flatMap((path) => ['--attach', path])
  return call(root, 'gh', [...action, '--body-file', body, ...files]).trim()
}

function sendToGitLab(change) {
  const { root, branch, target, title, summary, features } = change
  const project = 'projects/:fullpath'
  const ask = (args, input) => JSON.parse(call(root, 'glab', ['api', ...args], input))
  const query = `state=opened&source_branch=${encodeURIComponent(branch)}`
  const [open] = ask([`${project}/merge_requests?${query}`])
  const attached = filesOf(features)
  const addresses = new Map(
    attached.map((path) => [path, ask(['--method', 'POST', `${project}/uploads`, '--form', `file=@${path}`]).url]),
  )
  const review = describeReview(change, attached, (path) => addresses.get(path))
  const description = replaceReview(open?.description ?? summary, review)
  const [method, address, content] = open
    ? ['PUT', `${project}/merge_requests/${open.iid}`, { description }]
    : ['POST', `${project}/merge_requests`, { source_branch: branch, target_branch: target, title, description }]
  return ask(['--method', method, address, '--input', '-'], JSON.stringify(content)).web_url
}

export function sendForReview(change) {
  return /github/i.test(change.remote) ? sendToGitHub(change) : sendToGitLab(change)
}
