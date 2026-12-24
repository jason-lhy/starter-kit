import * as stylex from '@stylexjs/stylex'
import { useId, type KeyboardEvent, type ToggleEvent } from 'react'
import { IconButton } from './Button'
import { Icon, type IconName } from './Icon'
import { showFailure } from './Notices'
import { colour, motion, radius, screen, shadow, size, space, text } from './theme.stylex'

const EDGE = 8

const styles = stylex.create({
  menu: {
    position: 'fixed',
    inset: 'auto',
    minWidth: '200px',
    margin: 0,
    padding: space.xs,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: colour.line,
    borderRadius: radius.block,
    backgroundColor: colour.raised,
    boxShadow: shadow.raised,
    transitionProperty: 'opacity, transform, display, overlay',
    transitionDuration: motion.quick,
    transitionTimingFunction: motion.enter,
    transitionBehavior: 'allow-discrete',
    opacity: { default: 0, ':popover-open': { default: 1, '@starting-style': 0 } },
    transform: {
      default: 'translateY(-4px)',
      ':popover-open': { default: 'none', '@starting-style': 'translateY(-4px)' },
    },
  },
  item: {
    display: 'flex',
    alignItems: 'center',
    gap: space.sm,
    width: '100%',
    minHeight: { default: size.control, [screen.phone]: size.touch },
    paddingInline: space.sm,
    borderStyle: 'none',
    borderRadius: radius.control,
    backgroundColor: { default: 'transparent', ':hover': colour.hover, ':focus-visible': colour.hover },
    color: colour.text,
    fontSize: text.body,
    textAlign: 'start',
    cursor: 'pointer',
  },
  danger: { color: colour.danger },
})

export interface MenuItem {
  label: string
  icon: IconName
  onChoose: () => void | Promise<unknown>
  isDanger?: boolean
}

function placeBelowButton(event: ToggleEvent<HTMLDivElement>): void {
  if (event.newState !== 'open') return
  const menu = event.currentTarget
  const button = document.querySelector(`[popovertarget="${menu.id}"]`)
  if (!button) return
  const near = button.getBoundingClientRect()
  const fitsBelow = near.bottom + menu.offsetHeight + EDGE < window.innerHeight
  menu.style.top = `${fitsBelow ? near.bottom + 4 : Math.max(EDGE, near.top - menu.offsetHeight - 4)}px`
  const fitsBeside = near.left + menu.offsetWidth + EDGE < window.innerWidth
  menu.style.left = `${fitsBeside ? near.left : Math.max(EDGE, near.right - menu.offsetWidth)}px`
  menu.querySelector('button')?.focus()
}

function moveFocus(event: KeyboardEvent<HTMLDivElement>): void {
  const items = [...event.currentTarget.querySelectorAll('button')]
  const current = items.indexOf(document.activeElement as HTMLButtonElement)
  const targets: Record<string, number> = {
    ArrowDown: (current + 1) % items.length,
    ArrowUp: (current - 1 + items.length) % items.length,
    Home: 0,
    End: items.length - 1,
  }
  const target = targets[event.key]
  if (target === undefined) return
  event.preventDefault()
  items[target]?.focus()
}

/** The button with three dots, or another icon, and the choices behind it. */
export function Menu({ label, icon = 'more', items }: { label: string; icon?: IconName; items: MenuItem[] }) {
  const id = useId()

  async function choose(item: MenuItem) {
    document.getElementById(id)?.hidePopover()
    try {
      await item.onChoose()
    } catch (error) {
      showFailure(error)
    }
  }

  return (
    <>
      <IconButton icon={icon} label={label} opensMenu={id} />
      <div
        id={id}
        popover="auto"
        role="menu"
        aria-label={label}
        onToggle={placeBelowButton}
        onKeyDown={moveFocus}
        {...stylex.props(styles.menu)}
      >
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            onClick={() => void choose(item)}
            {...stylex.props(styles.item, item.isDanger && styles.danger)}
          >
            <Icon name={item.icon} />
            {item.label}
          </button>
        ))}
      </div>
    </>
  )
}
