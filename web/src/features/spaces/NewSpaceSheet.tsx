import { Sheet } from '../../ds'
import { goTo } from '../../platform'
import { SpaceForm } from './SpaceForm'
import { createSpace, type SpaceSettings } from './spaceRequests'

export function NewSpaceSheet({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  async function create(wanted: SpaceSettings) {
    const space = await createSpace(wanted)
    onClose()
    goTo(`/spaces/${space.id}`)
  }

  return (
    <Sheet isOpen={isOpen} onClose={onClose} title="New space" hint="A space keeps the work of one group together.">
      <SpaceForm onSave={create} onClose={onClose} />
    </Sheet>
  )
}
