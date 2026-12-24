import { useQuery } from '@tanstack/react-query'
import { request, RequestError, setTabPerson } from './client'
import { forgetSignedInPerson, SIGNED_IN_PERSON, useLoad, type Load } from './load'

export type WorkspaceRole = 'admin' | 'member'

export interface Person {
  id: string
  email: string
  name: string
  role: WorkspaceRole
  suspended: boolean
  createdAt: string
  lastSeenAt: string
}

async function loadSignedInPerson(): Promise<Person | null> {
  try {
    const person = await request<Person>('GET', '/api/me')
    setTabPerson(person.id)
    return person
  } catch (error) {
    if (error instanceof RequestError && error.status === 401) return null
    throw error
  }
}

export function useSignedInPerson(): Load<Person | null> {
  return useQuery({ queryKey: [SIGNED_IN_PERSON], queryFn: loadSignedInPerson })
}

export function usePeople(): Load<Person[]> {
  return useLoad('/api/people')
}

export async function signOut(where: 'here' | 'everywhere'): Promise<void> {
  await request('POST', where === 'here' ? '/api/sign-out' : '/api/sign-out-everywhere')
  setTabPerson('')
  forgetSignedInPerson()
}
