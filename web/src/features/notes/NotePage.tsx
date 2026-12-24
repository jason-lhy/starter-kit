import { useState } from 'react'
import type { Load, Space } from '../../api'
import {
  BackLink,
  Button,
  ConfirmSheet,
  LoadedContent,
  Menu,
  Nothing,
  Page,
  Section,
  showSuccess,
  Text,
} from '../../ds'
import { formatMoment, goTo } from '../../platform'
import { NoteForm } from './NoteForm'
import { changeNote, deleteNote, type Note } from './noteRequests'

interface NotePageProps {
  space: Space
  noteId: string
  notes: Load<Note[]>
}

export function NotePage({ space, noteId, notes }: NotePageProps) {
  const list = `/spaces/${space.id}/notes` as const
  const [changing, setChanging] = useState<Note | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const saved = notes.data?.find((note) => note.id === noteId)
  const note = saved ?? changing

  async function removeNote(note: Note) {
    await deleteNote(note)
    showSuccess('The note is deleted.')
    goTo(list)
  }

  const actions = saved && space.canEdit && !changing && (
    <>
      <Button icon="edit" onPress={() => setChanging(saved)}>
        Edit
      </Button>
      <Menu
        label="More for this note"
        items={[{ label: 'Delete note', icon: 'remove', isDanger: true, onChoose: () => setIsDeleting(true) }]}
      />
    </>
  )

  return (
    <Page
      title={note?.title ?? 'Note'}
      actions={actions}
      tabs={<BackLink to={list}>{`All notes of ${space.name}`}</BackLink>}
    >
      <LoadedContent from={notes}>
        {() => {
          if (!note) {
            return (
              <Nothing icon="page" title="This note is not here" hint="Somebody deleted it, or the link is wrong." />
            )
          }
          if (changing) {
            return (
              <NoteForm
                note={note}
                isDeleted={!saved}
                onSave={(wanted) => changeNote(note, wanted)}
                onClose={() => setChanging(null)}
              />
            )
          }
          return (
            <Section title="Text" hint={`Changed by ${note.changedByName}, ${formatMoment(note.changedAt)}`}>
              <Text asWritten>{note.text || 'This note has no text yet.'}</Text>
            </Section>
          )
        }}
      </LoadedContent>
      {saved && (
        <ConfirmSheet
          isOpen={isDeleting}
          onClose={() => setIsDeleting(false)}
          title={`Delete “${saved.title}”?`}
          hint="It is gone for everybody in this space, and you cannot get it back."
          confirmLabel="Delete note"
          onConfirm={() => removeNote(saved)}
        />
      )}
    </Page>
  )
}
