import { Columns, Page, Section, showSuccess, Text } from '../../ds'
import type { SpacePageProps } from '../spaceFeature'
import { MembersSection } from './MembersSection'
import { SpaceForm } from './SpaceForm'
import { changeSpace, type SpaceSettings } from './spaceRequests'

export function SpaceSettingsPage({ space, tabs }: SpacePageProps) {
  async function save(wanted: SpaceSettings) {
    await changeSpace(space, wanted)
    showSuccess('The space is saved.')
  }

  return (
    <Page title={space.name} tabs={tabs}>
      <Columns>
        <Section title="This space">
          {space.canManage ? (
            <SpaceForm key={space.id} space={space} onSave={save} />
          ) : (
            <Text>
              {space.visibility === 'open' ? 'Everybody in this app can see it.' : 'Only its members can see it.'} A
              lead of the space or an admin can change this.
            </Text>
          )}
        </Section>
        <MembersSection space={space} />
      </Columns>
    </Page>
  )
}
