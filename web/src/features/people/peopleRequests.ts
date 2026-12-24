import { change, useLoad, type Load, type Person, type WorkspaceRole } from '../../api'

export interface Invitation {
  id: string
  email: string
  role: WorkspaceRole
  expiresAt: string
}

export function useInvitations(): Load<Invitation[]> {
  return useLoad('/api/invitations')
}

export function invite(email: string, role: WorkspaceRole): Promise<Invitation> {
  return change('POST', '/api/invitations', { email, role })
}

export function withdrawInvitation(invitation: Invitation): Promise<void> {
  return change('DELETE', `/api/invitations/${invitation.id}`)
}

export function changePerson(person: Person, wanted: { role?: WorkspaceRole; suspended?: boolean }): Promise<Person> {
  return change('PATCH', `/api/people/${person.id}`, wanted)
}
