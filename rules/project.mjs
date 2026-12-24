import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const PRINTED_FILE = /^(web\/package-lock\.json|go\.sum|web\/dist\/)/

export function git(root, ...args) {
  return execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
    maxBuffer: 1e8,
  })
}

export function readProject(root) {
  const names = git(root, 'ls-files', '--cached', '--others', '--exclude-standard', '-z').split('\0')
  const files = [...new Set(names)].filter((name) => name && !PRINTED_FILE.test(name) && existsSync(join(root, name)))
  return {
    root,
    files,
    read: (name) => readFileSync(join(root, name), 'utf8'),
  }
}

export function findBase(root) {
  for (const name of ['origin/main', 'main', 'HEAD']) {
    try {
      return git(root, 'rev-parse', '--verify', '--quiet', name).trim()
    } catch {
      continue
    }
  }
  return null
}

export function changedFiles(root, base) {
  const changed = git(root, 'diff', '--name-only', '--no-renames', '-z', base).split('\0')
  const added = git(root, 'ls-files', '--others', '--exclude-standard', '-z').split('\0')
  return [...new Set([...changed, ...added])].filter(Boolean).sort()
}

export function savedVersion(root, base) {
  const isSaved = git(root, 'status', '--porcelain').trim() === ''
  return isSaved && base ? `${git(root, 'rev-parse', 'HEAD^{tree}').trim()} ${base}` : null
}

export function readAtBase(root, base, name) {
  try {
    return git(root, 'show', `${base}:${name}`)
  } catch {
    return null
  }
}

export function lineOf(text, index) {
  return text.slice(0, index).split('\n').length
}
