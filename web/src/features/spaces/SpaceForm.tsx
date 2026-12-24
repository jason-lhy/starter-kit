import type { Space, Visibility } from '../../api'
import { Form, SelectField, TextField } from '../../ds'
import type { SpaceSettings } from './spaceRequests'

const LONGEST_NAME = 80

const VISIBILITIES = [
  { value: 'open', label: 'Everybody in this app' },
  { value: 'private', label: 'Only its members and the admins' },
]

interface SpaceFormProps {
  space?: Space
  onSave: (wanted: SpaceSettings) => Promise<void>
  onClose?: () => void
}

export function SpaceForm({ space, onSave, onClose }: SpaceFormProps) {
  return (
    <Form
      sendLabel={space ? 'Save space' : 'Create space'}
      onSend={({ name = '', visibility }) => onSave({ name, visibility: visibility as Visibility })}
      onCancel={onClose}
    >
      <TextField name="name" label="Name" startValue={space?.name} maxLetters={LONGEST_NAME} />
      <SelectField
        name="visibility"
        label="Who can see it"
        startValue={space?.visibility ?? 'private'}
        choices={VISIBILITIES}
      />
    </Form>
  )
}
