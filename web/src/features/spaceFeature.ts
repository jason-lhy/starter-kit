import type { ComponentType, ReactNode } from 'react'
import type { Person, Space } from '../api'

export interface SpacePageProps {
  space: Space
  me: Person
  tabs: ReactNode
  itemId: string | undefined
}

export interface SpaceFeature {
  path: string
  label: string
  SpacePage: ComponentType<SpacePageProps>
}
