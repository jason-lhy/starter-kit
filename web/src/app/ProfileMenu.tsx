import { useState } from 'react'
import { signOut, type Person } from '../api'
import { Avatar, ConfirmSheet, DataList, Menu, type MenuItem } from '../ds'
import { chooseTheme, useTheme, type ThemeChoice } from '../platform'

const THEMES: Record<ThemeChoice, string> = { light: 'Light', dark: 'Dark', system: 'Like this computer' }

export function ProfileMenu({ me }: { me: Person }) {
  const theme = useTheme()
  const [isAsking, setIsAsking] = useState(false)
  const themeItems = (Object.keys(THEMES) as ThemeChoice[]).map((choice): MenuItem => ({
    label: THEMES[choice],
    icon: choice === theme ? 'check' : 'theme',
    onChoose: () => chooseTheme(choice),
  }))
  const items: MenuItem[] = [
    ...themeItems,
    { label: 'Sign out', icon: 'leave', onChoose: () => signOut('here') },
    { label: 'Sign out on all devices', icon: 'leave', onChoose: () => setIsAsking(true) },
  ]
  return (
    <>
      <DataList
        label="You"
        rows={[
          {
            key: me.id,
            start: <Avatar name={me.name} />,
            title: me.name,
            details: me.email,
            actions: <Menu label="Your settings" icon="settings" items={items} />,
          },
        ]}
      />
      <ConfirmSheet
        isOpen={isAsking}
        onClose={() => setIsAsking(false)}
        title="Sign out on all devices?"
        hint="Text that you have not saved in another window is lost."
        confirmLabel="Sign out everywhere"
        onConfirm={() => signOut('everywhere')}
      />
    </>
  )
}
