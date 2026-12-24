import { useState } from 'react'
import {
  ActionButton,
  Avatar,
  BackLink,
  Badge,
  Banner,
  Button,
  Columns,
  ConfirmSheet,
  DataList,
  Form,
  Link,
  LoadedContent,
  Menu,
  NavigationButton,
  NavigationLink,
  NavigationList,
  Nothing,
  Page,
  Section,
  SelectField,
  Sheet,
  showSuccess,
  Stack,
  Tabs,
  Text,
  TextAreaField,
  TextField,
} from '../ds'

const LONG_WAIT = 1500

function wait(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, LONG_WAIT))
}

async function fail(): Promise<void> {
  await Promise.reject(new Error('The server cannot be reached. Check your connection and try again.'))
}

export function Gallery() {
  return (
    <Page
      title="Gallery"
      actions={<Button icon="add">Page action</Button>}
      tabs={
        <Tabs
          label="Example tabs"
          current="Current tab"
          tabs={[
            { to: '/gallery', label: 'Current tab' },
            { to: '/', label: 'Back to the app' },
          ]}
        />
      }
    >
      <Text>Every page of this app is made of the parts below. To change how the app looks, change a part here.</Text>
      <Columns>
        <Buttons />
        <Fields />
        <Rows />
        <Labels />
        <LoadStates />
        <Dialogs />
      </Columns>
    </Page>
  )
}

function Buttons() {
  return (
    <Section title="Buttons" hint="One main button for each page or dialog.">
      <Stack>
        <Button kind="main" icon="check">
          Main
        </Button>
        <Button>Plain</Button>
        <Button kind="quiet">Quiet</Button>
        <Button kind="danger">Danger</Button>
        <Button kind="main" isBusy>
          Busy
        </Button>
        <ActionButton action={wait}>Works for a moment</ActionButton>
        <ActionButton action={fail}>Fails</ActionButton>
        <ActionButton action={async () => showSuccess('The example is saved.')}>Succeeds</ActionButton>
      </Stack>
    </Section>
  )
}

function Fields() {
  return (
    <Section title="Form" hint="Typed text stays in the fields when sending fails.">
      <Form sendLabel="Save example" onSend={fail} onCancel={() => showSuccess('Cancelled.')}>
        <TextField name="name" label="Name" hint="A hint says what belongs here." />
        <SelectField
          name="choice"
          label="Choice"
          choices={[
            { value: 'first', label: 'First choice' },
            { value: 'second', label: 'Second choice' },
          ]}
        />
        <TextAreaField name="text" label="Long text" startValue="Some text" />
      </Form>
    </Section>
  )
}

const FIRST_ROWS = ['Olivia Owner', 'Ana Alves', 'Ben']

function Rows() {
  const [names, setNames] = useState(FIRST_ROWS)
  return (
    <Section
      title="List"
      hint="New rows come in, deleted ones leave."
      actions={<Button onPress={() => setNames([`Person ${names.length + 1}`, ...names])}>Add row</Button>}
    >
      <DataList
        label="Example people"
        rows={names.map((name) => ({
          key: name,
          start: <Avatar name={name} />,
          title: name,
          details: 'Details in small letters',
          actions: (
            <Menu
              label={`Change ${name}`}
              items={[
                { label: 'Choose this', icon: 'check', onChoose: () => showSuccess(`You chose ${name}.`) },
                {
                  label: 'Delete row',
                  icon: 'remove',
                  isDanger: true,
                  onChoose: () => setNames(names.filter((other) => other !== name)),
                },
              ]}
            />
          ),
        }))}
      />
    </Section>
  )
}

function Labels() {
  return (
    <Section title="Labels and messages">
      <Stack>
        <Badge>Calm</Badge>
        <Badge tone="brand">Brand</Badge>
        <Badge tone="good">Good</Badge>
        <Badge tone="bad">Bad</Badge>
        <Link to="/gallery">A link inside the app</Link>
        <BackLink to="/gallery">Back to the list</BackLink>
        <NavigationList>
          <NavigationLink to="/gallery" icon="page" isCurrent>
            Current place
          </NavigationLink>
          <NavigationLink to="/gallery" icon="person" isCurrent={false}>
            Other place
          </NavigationLink>
          <NavigationButton icon="add" onPress={() => showSuccess('Added.')}>
            Add a place
          </NavigationButton>
        </NavigationList>
        <Banner>A message that stays.</Banner>
        <Banner isFailure>A message about something that failed.</Banner>
      </Stack>
    </Section>
  )
}

const NO_DATA = { data: undefined, error: null, refetch: wait }

function LoadStates() {
  return (
    <Section title="Loading, failed, empty">
      <LoadedContent from={NO_DATA}>{() => null}</LoadedContent>
      <LoadedContent from={{ ...NO_DATA, error: new Error('The server cannot be reached.') }}>
        {() => null}
      </LoadedContent>
      <LoadedContent
        from={{ ...NO_DATA, data: [] }}
        nothing={
          <Nothing
            icon="page"
            title="Nothing yet"
            hint="Says what belongs here."
            action={<Button>First step</Button>}
          />
        }
      >
        {() => null}
      </LoadedContent>
    </Section>
  )
}

function Dialogs() {
  const [open, setOpen] = useState<'none' | 'sheet' | 'question'>('none')
  return (
    <Section title="Dialogs">
      <Stack>
        <Button onPress={() => setOpen('sheet')}>Open dialog</Button>
        <Button onPress={() => setOpen('question')}>Ask a question</Button>
      </Stack>
      <Sheet isOpen={open === 'sheet'} onClose={() => setOpen('none')} title="Dialog" hint="Escape closes it.">
        <Text>Content of the dialog.</Text>
      </Sheet>
      <ConfirmSheet
        isOpen={open === 'question'}
        onClose={() => setOpen('none')}
        title="Delete the example?"
        hint="The question says what happens."
        confirmLabel="Delete example"
        onConfirm={wait}
      />
    </Section>
  )
}
