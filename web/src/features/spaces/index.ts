import type { SpaceFeature } from '../spaceFeature'
import { SpaceSettingsPage } from './SpaceSettingsPage'

export { NewSpaceSheet } from './NewSpaceSheet'
export const spaceSettings: SpaceFeature = { path: 'settings', label: 'Settings', SpacePage: SpaceSettingsPage }
