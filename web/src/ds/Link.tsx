import * as stylex from '@stylexjs/stylex'
import type { MouseEvent, ReactNode } from 'react'
import { goTo } from '../platform'
import { Icon, type IconName } from './Icon'
import { colour, motion, radius, screen, size, space, text, weight } from './theme.stylex'

const styles = stylex.create({
  link: { color: colour.brand, textDecoration: { default: 'none', ':hover': 'underline' }, fontWeight: weight.strong },
  back: {
    display: 'inline-flex',
    alignItems: 'center',
    justifySelf: 'start',
    gap: space.sm,
    minHeight: { default: size.control, [screen.phone]: size.touch },
    fontSize: text.body,
  },
  navigation: {
    display: 'flex',
    alignItems: 'center',
    gap: space.sm,
    minHeight: { default: size.control, [screen.phone]: size.touch },
    paddingInline: space.sm,
    borderRadius: radius.control,
    color: colour.textSoft,
    backgroundColor: { default: 'transparent', ':hover': colour.hover },
    fontSize: text.body,
    fontWeight: weight.normal,
    textDecoration: 'none',
    textAlign: 'start',
    borderStyle: 'none',
    cursor: 'pointer',
    transitionProperty: 'background-color',
    transitionDuration: motion.quick,
  },
  current: { backgroundColor: colour.selected, color: colour.text, fontWeight: weight.strong },
  list: { display: 'grid', gap: space.xs },
  label: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
})

function followInsideApp(event: MouseEvent<HTMLAnchorElement>, path: string): void {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  goTo(path)
}

export function Link({ to, children }: { to: `/${string}`; children: ReactNode }) {
  return (
    <a href={to} onClick={(event) => followInsideApp(event, to)} {...stylex.props(styles.link)}>
      {children}
    </a>
  )
}

/** From one item back to its list. It stands where other pages have their tabs. */
export function BackLink({ to, children }: { to: `/${string}`; children: string }) {
  return (
    <a href={to} onClick={(event) => followInsideApp(event, to)} {...stylex.props(styles.link, styles.back)}>
      <Icon name="back" />
      {children}
    </a>
  )
}

interface NavigationLinkProps {
  to: `/${string}`
  icon: IconName
  isCurrent: boolean
  children: string
}

export function NavigationLink({ to, icon, isCurrent, children }: NavigationLinkProps) {
  return (
    <a
      href={to}
      aria-current={isCurrent ? 'page' : undefined}
      onClick={(event) => followInsideApp(event, to)}
      {...stylex.props(styles.navigation, isCurrent && styles.current)}
    >
      <Icon name={icon} />
      <span {...stylex.props(styles.label)}>{children}</span>
    </a>
  )
}

/** Looks like a place in the navigation, but does something here. */
export function NavigationButton({
  icon,
  onPress,
  children,
}: {
  icon: IconName
  onPress: () => void
  children: string
}) {
  return (
    <button type="button" onClick={onPress} {...stylex.props(styles.navigation)}>
      <Icon name={icon} />
      <span {...stylex.props(styles.label)}>{children}</span>
    </button>
  )
}

export function NavigationList({ children }: { children: ReactNode }) {
  return <div {...stylex.props(styles.list)}>{children}</div>
}
