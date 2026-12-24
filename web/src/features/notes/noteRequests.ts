import { change, useLoad, type Load } from '../../api'

export interface Note {
  id: string
  spaceId: string
  title: string
  text: string
  version: number
  changedById: string
  changedByName: string
  createdAt: string
  changedAt: string
}

export interface NoteText {
  title: string
  text: string
}

export function useNotes(spaceId: string): Load<Note[]> {
  return useLoad(`/api/spaces/${spaceId}/notes`)
}

export function createNote(spaceId: string, wanted: NoteText): Promise<Note> {
  return change('POST', `/api/spaces/${spaceId}/notes`, wanted)
}

export function changeNote(note: Note, wanted: NoteText): Promise<Note> {
  return change('PATCH', `/api/spaces/${note.spaceId}/notes/${note.id}`, { ...wanted, version: note.version })
}

export function deleteNote(note: Note): Promise<void> {
  return change('DELETE', `/api/spaces/${note.spaceId}/notes/${note.id}`)
}
