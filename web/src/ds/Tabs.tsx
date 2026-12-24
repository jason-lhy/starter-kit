import * as stylex from '@stylexjs/stylex'
import { goTo } from '../platform'
import { colour, motion, screen, size, space, text, weight } from './theme.stylex'

const styles = stylex.create({
  tabs: {
    display: 'flex',
    gap: space.lg,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: colour.line,
  },
  tab: {
    display: 'inline-flex',
    alignItems: 'center',
    minHeight: { default: size.control, [screen.phone]: size.touch },
    marginBottom: '-1px',
    borderBottomWidth: 2,
    borderBottomStyle: 'solid',
    borderBottomColor: 'transparent',
    fontSize: text.body,
    fontWeight: weight.strong,
    color: { default: colour.textFaint, ':hover': colour.text },
    textDecoration: 'none',
    transitionProperty: 'color, border-color',
    transitionDuration: motion.quick,
  },
  current: { borderBottomColor: colour.brand, color: colour.text },
})

interface Tab {
  to: `/${string}`
  label: string
}

export function Tabs({ label, tabs, current }: { label: string; tabs: Tab[]; current: string }) {
  return (
    <nav aria-label={label} {...stylex.props(styles.tabs)}>
      {tabs.map((tab) => (
        <a
          key={tab.to}
          href={tab.to}
          aria-current={tab.label === current ? 'page' : undefined}
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey) return
            event.preventDefault()
            goTo(tab.to)
          }}
          {...stylex.props(styles.tab, tab.label === current && styles.current)}
        >
          {tab.label}
        </a>
      ))}
    </nav>
  )
}
