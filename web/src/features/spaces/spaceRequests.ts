import { change, useLoad, type Load, type Person, type Space, type Visibility } from '../../api'

export type SpaceRole = 'lead' | 'editor' | 'viewer'

export interface SpaceMember {
  spaceId: string
  personId: string
  role: SpaceRole
  name: string
  email: string
}

export interface SpaceSettings {
  name: string
  visibility: Visibility
}

export function useSpaceMembers(spaceId: string): Load<SpaceMember[]> {
  return useLoad(`/api/spaces/${spaceId}/members`)
}

export function createSpace(wanted: SpaceSettings): Promise<Space> {
  return change('POST', '/api/spaces', wanted)
}

export function changeSpace(space: Space, wanted: SpaceSettings): Promise<Space> {
  return change('PATCH', `/api/spaces/${space.id}`, wanted)
}

export function saveSpaceMember(space: Space, personId: Person['id'], role: SpaceRole): Promise<void> {
  return change('PUT', `/api/spaces/${space.id}/members/${personId}`, { role })
}

export function removeSpaceMember(space: Space, personId: Person['id']): Promise<void> {
  return change('DELETE', `/api/spaces/${space.id}/members/${personId}`)
}
