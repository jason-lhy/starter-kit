import { useState } from 'react'
import type { WorkspaceRole } from '../../api'
import {
  ActionButton,
  Button,
  DataList,
  Form,
  LoadedContent,
  Nothing,
  Section,
  SelectField,
  Sheet,
  showSuccess,
  TextField,
  type FormValues,
} from '../../ds'
import { formatMoment } from '../../platform'
import { invite, useInvitations, withdrawInvitation, type Invitation } from './peopleRequests'

const ROLES = [
  { value: 'member', label: 'Member: works in the spaces' },
  { value: 'admin', label: 'Admin: also invites people and sees every space' },
]

function describe({ expiresAt, role }: Invitation): string {
  const isExpired = new Date(expiresAt) <= new Date()
  return `${role === 'admin' ? 'Admin' : 'Member'}, ${isExpired ? 'expired' : 'valid until'} ${formatMoment(expiresAt)}`
}

export function InvitationsSection() {
  const invitations = useInvitations()
  const [isInviting, setIsInviting] = useState(false)

  async function sendInvitation({ email = '', role }: FormValues) {
    const invitation = await invite(email, role as WorkspaceRole)
    setIsInviting(false)
    showSuccess(`${invitation.email} can join now. Send them the address of this app.`)
  }

  return (
    <Section
      title="Invitations"
      hint="Only invited people can sign in. The app sends no email: tell them the address of this app yourself."
      actions={
        <Button kind="main" icon="add" onPress={() => setIsInviting(true)}>
          Invite somebody
        </Button>
      }
    >
      <LoadedContent
        from={invitations}
        nothing={<Nothing icon="person" title="No open invitations" hint="Everybody you invited has joined." />}
      >
        {(loaded) => (
          <DataList
            label="Invitations"
            rows={loaded.map((invitation) => ({
              key: invitation.id,
              title: invitation.email,
              details: describe(invitation),
              actions: (
                <ActionButton kind="quiet" action={() => withdrawInvitation(invitation)}>
                  Withdraw
                </ActionButton>
              ),
            }))}
          />
        )}
      </LoadedContent>
      <Sheet isOpen={isInviting} onClose={() => setIsInviting(false)} title="Invite somebody">
        <Form sendLabel="Invite" onSend={sendInvitation} onCancel={() => setIsInviting(false)}>
          <TextField name="email" label="Email" type="email" hint="The address of their Google account." />
          <SelectField name="role" label="Role" choices={ROLES} />
        </Form>
      </Sheet>
    </Section>
  )
}
