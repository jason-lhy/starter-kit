import { extname } from 'node:path'
import { parseCode, visitTokens } from './code.mjs'
import { lineOf } from './project.mjs'

const DIRECTIVE = /^(\/\/go:(embed|build|generate)\b|\/\/\/ <reference |-- \+goose |#!|# syntax=)/
const SWITCHES_OFF_A_CHECK = /nolint|eslint-disable|@ts-(ignore|expect-error|nocheck)|prettier-ignore|lint:ignore/
const EXPLAINS_SHARED_NAME = {
  '.go': {
    folder: /^internal\/domain\//,
    next: /^(type|func|var|const) (\([^)]*\) )?[A-Z]/,
  },
  '.ts': { folder: /^web\/src\/ds\//, next: /^export / },
  '.tsx': { folder: /^web\/src\/ds\//, next: /^export / },
}
const LONGEST_EXPLANATION = 3
const WHERE_REASONS_BELONG = 'Say it with a name, a type or a test. Put a reason in docs/decisions.md.'

function scan(text, { line, block, quotes }) {
  const found = []
  let index = 0
  while (index < text.length) {
    if (line && text.startsWith(line, index)) {
      const end = text.indexOf('\n', index) === -1 ? text.length : text.indexOf('\n', index)
      found.push({ start: index, end })
      index = end
    } else if (block && text.startsWith(block[0], index)) {
      const end = text.indexOf(block[1], index + 2)
      found.push({ start: index, end: end === -1 ? text.length : end + 2 })
      index = found.at(-1).end
    } else if (quotes.includes(text[index])) {
      index = endOfQuote(text, index)
    } else {
      index += 1
    }
  }
  return found
}

function endOfQuote(text, start) {
  const quote = text[start]
  let index = start + 1
  while (index < text.length && text[index] !== quote) {
    index += text[index] === '\\' && quote !== '`' ? 2 : 1
  }
  return index + 1
}

function commentsInCode(name, text) {
  const found = new Map()
  visitTokens(parseCode(name, text), (range) => found.set(range.pos, { start: range.pos, end: range.end }))
  return [...found.values()]
}

function commentsWithHash(text) {
  return [...text.matchAll(/^[ \t]*(#.*)$/gm)].map((match) => {
    const start = match.index + match[0].indexOf('#')
    return { start, end: start + match[1].length }
  })
}

const READERS = {
  '.go': (_, text) => scan(text, { line: '//', block: ['/*', '*/'], quotes: ['"', "'", '`'] }),
  '.sql': (_, text) => scan(text, { line: '--', block: ['/*', '*/'], quotes: ["'", '"'] }),
  '.css': (_, text) => scan(text, { block: ['/*', '*/'], quotes: ["'", '"'] }),
  '.html': (_, text) => scan(text, { block: ['<!--', '-->'], quotes: [] }),
  '.ts': commentsInCode,
  '.tsx': commentsInCode,
  '.js': commentsInCode,
  '.mjs': commentsInCode,
  '.yml': (_, text) => commentsWithHash(text),
  '.sh': (_, text) => commentsWithHash(text),
}
const HASH_FILES = /(^|\/)(Dockerfile|Makefile|Caddyfile|pre-push)$/

function joinLines(text, comments) {
  const blocks = []
  for (const comment of comments) {
    const last = blocks.at(-1)
    if (last && /^\r?\n[ \t]*$/.test(text.slice(last.end, comment.start))) last.end = comment.end
    else blocks.push({ ...comment })
  }
  return blocks
}

function isAllowed(name, text, { start, end }) {
  const comment = text.slice(start, end)
  if (SWITCHES_OFF_A_CHECK.test(comment)) return false
  if (comment.split('\n').every((line) => DIRECTIVE.test(line.trim())) || comment.includes('https://')) return true
  const place = EXPLAINS_SHARED_NAME[extname(name)]
  if (!place?.folder.test(name)) return false
  return comment.split('\n').length <= LONGEST_EXPLANATION && place.next.test(text.slice(end).trimStart())
}

export function checkCommentsIn(name, text) {
  const readComments = READERS[extname(name)] ?? (HASH_FILES.test(name) ? READERS['.sh'] : null)
  if (!readComments) return []
  return joinLines(text, readComments(name, text))
    .filter((block) => !isAllowed(name, text, block))
    .map(({ start, end }) => {
      const comment = text.slice(start, end)
      const problem = SWITCHES_OFF_A_CHECK.test(comment)
        ? 'this switches a check off. Repair the code instead.'
        : `no comments here. ${WHERE_REASONS_BELONG}`
      return `${name}:${lineOf(text, start)}: ${problem}`
    })
}

export function checkComments({ files, read }) {
  return files.flatMap((name) => checkCommentsIn(name, read(name)))
}
