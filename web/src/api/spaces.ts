import { useLoad, type Load } from './load'

export type Visibility = 'open' | 'private'

export interface Space {
  id: string
  name: string
  visibility: Visibility
  canEdit: boolean
  canManage: boolean
}

export function useSpaces(): Load<Space[]> {
  return useLoad('/api/spaces')
}
