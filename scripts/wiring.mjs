import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

export const EXAMPLE = { one: 'note', many: 'notes' }
const MIGRATIONS = 'internal/adapter/sqlite/migrations'
const STORED_TEMPLATE = 'scripts/feature-template'

const FILES = [
  'internal/domain/note.go',
  'internal/application/note_service.go',
  'internal/adapter/sqlite/note_repository.go',
  'internal/adapter/http/note_handlers.go',
  'internal/adapter/http/notes_test.go',
  'web/src/features/notes/index.ts',
  'web/src/features/notes/noteRequests.ts',
  'web/src/features/notes/NoteForm.tsx',
  'web/src/features/notes/NotePage.tsx',
  'web/src/features/notes/NotesPage.tsx',
  'web/e2e/notes.spec.ts',
]
const TABLE = `${MIGRATIONS}/notes.sql`

const WIRES = [
  {
    file: 'internal/domain/store.go',
    after: /^\t\w+Reader$/,
    lines: ['\tNoteReader'],
  },
  {
    file: 'internal/domain/store.go',
    after: /^\t\w+Writer$/,
    lines: ['\tNoteWriter'],
  },
  {
    file: 'internal/application/app.go',
    after: /^\t\w+ +\*\w+Service$/,
    lines: ['\tNotes *NoteService'],
  },
  {
    file: 'internal/application/app.go',
    after: /^\t\t\w+: +&\w+Service\{deps\},$/,
    lines: ['\t\tNotes: &NoteService{deps},'],
  },
  {
    file: 'internal/adapter/http/routes.go',
    after: /^\t\t\{"\w+ \/api\/spaces\/\{spaceId\}\//,
    lines: [
      '\t\t{"GET /api/spaces/{spaceId}/notes", SpaceReader, s.listNotes},',
      '\t\t{"POST /api/spaces/{spaceId}/notes", SpaceEditor, s.createNote},',
      '\t\t{"PATCH /api/spaces/{spaceId}/notes/{noteId}", SpaceEditor, s.changeNote},',
      '\t\t{"DELETE /api/spaces/{spaceId}/notes/{noteId}", SpaceEditor, s.deleteNote},',
    ],
  },
  {
    file: 'internal/adapter/http/access_test.go',
    after: /^\towner\.Post\("\/api\/invitations"/,
    lines: [
      '\tvar note domain.Note',
      '\towner.Post("/api/spaces/"+spaceID+"/notes", map[string]string{"title": "Menu", "text": ""}).Expect(http.StatusCreated).Into(&note)',
    ],
  },
  {
    file: 'internal/adapter/http/access_test.go',
    after: /^\t\t"\{\w+Id\}"/,
    lines: ['\t\t"{noteId}", note.ID,'],
  },
  { file: 'rules/tables.txt', after: /^\w+ \w+$/, lines: ['notes space'] },
  {
    file: 'web/src/app/spaceFeatures.ts',
    after: /^/,
    before: true,
    lines: ["import { notes } from '../features/notes'"],
  },
]
const MENU = { file: 'web/src/app/spaceFeatures.ts', last: 'spaceSettings]', entry: 'notes, ' }

export function rename(text, { one, many }) {
  const capital = (word) => word[0].toUpperCase() + word.slice(1)
  return text
    .replaceAll('notes', many)
    .replaceAll('Notes', capital(many))
    .replaceAll('note', one)
    .replaceAll('Note', capital(one))
}

function edit(root, file, change) {
  writeFileSync(join(root, file), change(readFileSync(join(root, file), 'utf8')))
}

const sameWords = (line) => line.replace(/\s+/g, ' ').trim()

export function connect(root, feature) {
  for (const { file, after, before, lines } of WIRES) {
    edit(root, file, (text) => {
      const content = text.split('\n')
      const place = before ? 0 : content.findLastIndex((line) => after.test(line)) + 1
      if (!before && place === 0) throw new Error(`${file} has changed too much: no place for the new feature found`)
      content.splice(place, 0, ...lines.map((line) => rename(line, feature)))
      return content.join('\n')
    })
  }
  edit(root, MENU.file, (text) => text.replace(MENU.last, `${rename(MENU.entry, feature)}${MENU.last}`))
}

export function disconnectExample(root) {
  for (const { file, lines } of WIRES) {
    const removed = new Set(lines.map(sameWords))
    edit(root, file, (text) =>
      text
        .split('\n')
        .filter((line) => !removed.has(sameWords(line)))
        .join('\n'),
    )
  }
  edit(root, MENU.file, (text) => text.replace(MENU.entry, ''))
  edit(root, '.claude/skills/verify/features/README.md', (text) => text.replace(/^- .*\(\.\/notes\.md\).*\n/m, ''))
}

export function hasExample(root) {
  return existsSync(join(root, FILES[0]))
}

function exampleTable(root) {
  return `${MIGRATIONS}/${readdirSync(join(root, MIGRATIONS)).find((name) => name.endsWith('_notes.sql'))}`
}

export function nextMigration(root, name) {
  const last = Math.max(...readdirSync(join(root, MIGRATIONS)).map((file) => Number.parseInt(file, 10)))
  return `${MIGRATIONS}/${String(last + 1).padStart(4, '0')}_${name}.sql`
}

export function readTemplate(root) {
  const isInUse = hasExample(root)
  return [...FILES, TABLE].map((name) => {
    const source = isInUse ? (name === TABLE ? exampleTable(root) : name) : `${STORED_TEMPLATE}/${name}.txt`
    return { name, text: readFileSync(join(root, source), 'utf8') }
  })
}

export function storeTemplate(root) {
  for (const { name, text } of readTemplate(root)) {
    const target = join(root, STORED_TEMPLATE, `${name}.txt`)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, text)
    if (name !== TABLE) rmSync(join(root, name))
  }
}
