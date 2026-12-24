import { rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { disconnectExample, hasExample, nextMigration, storeTemplate } from './wiring.mjs'

const root = resolve(import.meta.dirname, '..')
if (!hasExample(root)) {
  console.error('The example Notes is gone already.')
  process.exit(1)
}
storeTemplate(root)
writeFileSync(join(root, nextMigration(root, 'remove_notes')), '-- +goose Up\nDROP TABLE notes;\n')
disconnectExample(root)
rmSync(resolve(root, 'web/src/features/notes'), { recursive: true })
rmSync(resolve(root, 'docs/plans/notes.md'), { force: true })
rmSync(resolve(root, '.claude/skills/verify/features/notes.md'), { force: true })
spawnSync('make', ['format'], { cwd: root, stdio: 'ignore' })
console.log('Notes is out of the app. make new-feature still copies it, from scripts/feature-template.')
