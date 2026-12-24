import { useState } from 'react'
import { Button, DataList, Link, LoadedContent, Nothing, Page, Sheet } from '../../ds'
import { formatMoment } from '../../platform'
import type { SpacePageProps } from '../spaceFeature'
import { NoteForm } from './NoteForm'
import { NotePage } from './NotePage'
import { createNote, useNotes } from './noteRequests'

export function NotesPage({ space, tabs, itemId }: SpacePageProps) {
  const notes = useNotes(space.id)
  const [isCreating, setIsCreating] = useState(false)
  if (itemId) return <NotePage key={itemId} space={space} noteId={itemId} notes={notes} />

  const newNote = space.canEdit && (
    <Button kind="main" icon="add" onPress={() => setIsCreating(true)}>
      New note
    </Button>
  )

  return (
    <Page title={space.name} tabs={tabs} actions={newNote}>
      <LoadedContent
        from={notes}
        nothing={
          <Nothing icon="page" title="No notes yet" hint="Write down what everybody in this space should know." />
        }
      >
        {(loaded) => (
          <DataList
            label="Notes"
            rows={loaded.map((note) => ({
              key: note.id,
              title: <Link to={`/spaces/${space.id}/notes/${note.id}`}>{note.title}</Link>,
              details: `${note.changedByName}, ${formatMoment(note.changedAt)}`,
            }))}
          />
        )}
      </LoadedContent>
      <Sheet isOpen={isCreating} onClose={() => setIsCreating(false)} title="New note">
        <NoteForm onSave={(wanted) => createNote(space.id, wanted)} onClose={() => setIsCreating(false)} />
      </Sheet>
    </Page>
  )
}
