import { useState } from 'react'
import { usePeople, type Person } from '../../api'
import {
  Avatar,
  Badge,
  ConfirmSheet,
  DataList,
  LoadedContent,
  Menu,
  Page,
  Section,
  showSuccess,
  type MenuItem,
} from '../../ds'
import { InvitationsSection } from './InvitationsSection'
import { changePerson } from './peopleRequests'

type Question = { person: Person; about: 'suspend' | 'remove admin' }

function questionText({ person, about }: Question) {
  return about === 'suspend'
    ? {
        title: `Suspend ${person.name}?`,
        hint: 'They are signed out at once and cannot come back until you restore their access. Their work stays.',
        confirmLabel: 'Suspend',
        change: { suspended: true },
      }
    : {
        title: `Remove the admin rights of ${person.name}?`,
        hint: 'They can no longer invite people or see private spaces of others. Their open invitations end.',
        confirmLabel: 'Remove admin rights',
        change: { role: 'member' as const },
      }
}

export function PeoplePage({ me }: { me: Person }) {
  const people = usePeople()
  const [question, setQuestion] = useState<Question | null>(null)
  const [isAsking, setIsAsking] = useState(false)
  const asked = question && questionText(question)

  function ask(next: Question) {
    setQuestion(next)
    setIsAsking(true)
  }

  async function restore(person: Person) {
    await changePerson(person, { suspended: false })
    showSuccess(`${person.name} can sign in again.`)
  }

  function actionsFor(person: Person): MenuItem[] {
    if (person.suspended) return [{ label: 'Restore access', icon: 'check', onChoose: () => restore(person) }]
    return [
      person.role === 'admin'
        ? { label: 'Remove admin rights', icon: 'person', onChoose: () => ask({ person, about: 'remove admin' }) }
        : { label: 'Make admin', icon: 'person', onChoose: () => changePerson(person, { role: 'admin' }) },
      { label: 'Suspend', icon: 'lock', isDanger: true, onChoose: () => ask({ person, about: 'suspend' }) },
    ]
  }

  return (
    <Page title="People">
      <Section title="Everybody in this app">
        <LoadedContent from={people}>
          {(loaded) => (
            <DataList
              label="People"
              rows={loaded.map((person) => ({
                key: person.id,
                start: <Avatar name={person.name} />,
                title: person.id === me.id ? `${person.name} (you)` : person.name,
                details: person.email,
                actions: (
                  <>
                    {person.suspended && <Badge tone="bad">Suspended</Badge>}
                    {person.role === 'admin' && <Badge tone="brand">Admin</Badge>}
                    {me.role === 'admin' && person.id !== me.id && (
                      <Menu label={`Change ${person.name}`} items={actionsFor(person)} />
                    )}
                  </>
                ),
              }))}
            />
          )}
        </LoadedContent>
      </Section>
      {me.role === 'admin' && <InvitationsSection />}
      {question && asked && (
        <ConfirmSheet
          isOpen={isAsking}
          onClose={() => setIsAsking(false)}
          title={asked.title}
          hint={asked.hint}
          confirmLabel={asked.confirmLabel}
          onConfirm={() => changePerson(question.person, asked.change)}
        />
      )}
    </Page>
  )
}
