import { existsSync, readFileSync } from 'node:fs'
import { relative } from 'node:path'
import { checkCommentsIn } from '../../rules/comments.mjs'
import { checkWebFile } from '../../rules/web.mjs'

const input = JSON.parse(readFileSync(0, 'utf8'))
const file = input.tool_input.file_path
const name = relative(process.env.CLAUDE_PROJECT_DIR, file)

if (!name.startsWith('..') && existsSync(file)) {
  const text = readFileSync(file, 'utf8')
  const problems = checkCommentsIn(name, text)
  if (/^web\/src\/.*\.tsx?$/.test(name)) problems.push(...checkWebFile(name, text))
  if (problems.length > 0) {
    process.stderr.write(`Repair this now:\n${problems.join('\n')}\n`)
    process.exitCode = 2
  }
}
