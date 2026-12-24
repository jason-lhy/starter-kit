import { useState } from 'react'
import { usePeople, type Space } from '../../api'
import {
  Avatar,
  Badge,
  Button,
  DataList,
  Form,
  LoadedContent,
  Menu,
  Nothing,
  Section,
  SelectField,
  Sheet,
  Text,
  type FormValues,
  type MenuItem,
} from '../../ds'
import { removeSpaceMember, saveSpaceMember, useSpaceMembers, type SpaceMember, type SpaceRole } from './spaceRequests'

const ROLE_LABELS: Record<SpaceRole, string> = { lead: 'Lead', editor: 'Editor', viewer: 'Viewer' }

const ROLE_CHOICES = [
  { value: 'editor', label: 'Editor: reads and changes everything here' },
  { value: 'viewer', label: 'Viewer: only reads' },
  { value: 'lead', label: 'Lead: also decides who is in this space' },
]

function actionsFor(space: Space, member: SpaceMember): MenuItem[] {
  const otherRoles = (Object.keys(ROLE_LABELS) as SpaceRole[]).filter((role) => role !== member.role)
  return [
    ...otherRoles.map((role) => ({
      label: `Make ${ROLE_LABELS[role].toLowerCase()}`,
      icon: 'person' as const,
      onChoose: () => saveSpaceMember(space, member.personId, role),
    })),
    {
      label: 'Remove from this space',
      icon: 'leave',
      isDanger: true,
      onChoose: () => removeSpaceMember(space, member.personId),
    },
  ]
}

export function MembersSection({ space }: { space: Space }) {
  const members = useSpaceMembers(space.id)
  const [isAdding, setIsAdding] = useState(false)
  const addMember = space.canManage && (
    <Button icon="add" onPress={() => setIsAdding(true)}>
      Add member
    </Button>
  )

  return (
    <Section title="Members" hint="In an open space, everybody else reads and changes things too." actions={addMember}>
      <LoadedContent
        from={members}
        nothing={<Nothing icon="person" title="No members" hint="Add somebody to give them a role in this space." />}
      >
        {(loaded) => (
          <DataList
            label="Members"
            rows={loaded.map((member) => ({
              key: member.personId,
              start: <Avatar name={member.name} />,
              title: member.name,
              details: member.email,
              actions: (
                <>
                  <Badge tone={member.role === 'lead' ? 'brand' : 'calm'}>{ROLE_LABELS[member.role]}</Badge>
                  {space.canManage && <Menu label={`Change ${member.name}`} items={actionsFor(space, member)} />}
                </>
              ),
            }))}
          />
        )}
      </LoadedContent>
      <Sheet isOpen={isAdding} onClose={() => setIsAdding(false)} title="Add member">
        <LoadedContent from={members}>
          {(loaded) => <AddMemberForm space={space} members={loaded} onClose={() => setIsAdding(false)} />}
        </LoadedContent>
      </Sheet>
    </Section>
  )
}

function AddMemberForm({ space, members, onClose }: { space: Space; members: SpaceMember[]; onClose: () => void }) {
  const people = usePeople()
  const memberIds = new Set(members.map((member) => member.personId))

  async function add({ personId = '', role }: FormValues) {
    await saveSpaceMember(space, personId, role as SpaceRole)
    onClose()
  }

  return (
    <LoadedContent from={people}>
      {(loaded) => {
        const others = loaded.filter((person) => !person.suspended && !memberIds.has(person.id))
        if (others.length === 0) return <Text>Everybody is in this space already. Invite new people first.</Text>
        return (
          <Form sendLabel="Add" onSend={add} onCancel={onClose}>
            <SelectField
              name="personId"
              label="Person"
              choices={others.map((person) => ({ value: person.id, label: `${person.name} (${person.email})` }))}
            />
            <SelectField name="role" label="Role" choices={ROLE_CHOICES} />
          </Form>
        )
      }}
    </LoadedContent>
  )
}
