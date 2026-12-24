import { useState } from 'react'
import { Banner, Form, Section, Stack, Text, TextAreaField, TextField } from '../../ds'
import type { Note, NoteText } from './noteRequests'

const LONGEST_TITLE = 200
const LONGEST_TEXT = 20_000

interface NoteFormProps {
  note?: Note
  isDeleted?: boolean
  onSave: (wanted: NoteText) => Promise<unknown>
  onClose: () => void
}

export function NoteForm({ note, isDeleted = false, onSave, onClose }: NoteFormProps) {
  const [start] = useState(note)
  const isOvertaken = note !== undefined && note.version !== start?.version

  async function send({ title = '', text = '' }: Record<string, string>) {
    await onSave({ title, text })
    onClose()
  }

  return (
    <Stack>
      {isDeleted && <Banner isFailure>Somebody deleted this note. Copy your text into a new note to keep it.</Banner>}
      {isOvertaken && (
        <Section
          title={`${note.changedByName} changed this note meanwhile`}
          hint="Saving replaces this with your text."
        >
          <Text>{note.title}</Text>
          <Text asWritten>{note.text}</Text>
        </Section>
      )}
      <Form sendLabel={note ? 'Save note' : 'Create note'} onSend={send} onCancel={onClose}>
        <TextField name="title" label="Title" startValue={start?.title} maxLetters={LONGEST_TITLE} />
        <TextAreaField name="text" label="Text" startValue={start?.text} maxLetters={LONGEST_TEXT} />
      </Form>
    </Stack>
  )
}
