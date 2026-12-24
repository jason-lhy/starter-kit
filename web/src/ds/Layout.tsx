import * as stylex from '@stylexjs/stylex'
import { useCallback, type ReactNode } from 'react'
import { BrandMark } from './BrandMark'
import { IconButton } from './Button'
import { Notices } from './Notices'
import { colour, motion, screen, size, space } from './theme.stylex'

const NAVIGATION_ID = 'app-navigation'

const styles = stylex.create({
  canvas: { minHeight: '100%', backgroundColor: colour.canvas, color: colour.text },
  stack: { display: 'grid', alignContent: 'start', gap: space.lg, minWidth: 0 },
  columns: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
    alignItems: 'start',
    gap: space.lg,
  },
  frame: {
    display: 'grid',
    gridTemplateColumns: { default: `${size.sidebar} minmax(0, 1fr)`, [screen.phone]: 'minmax(0, 1fr)' },
    gridTemplateRows: { default: '1fr', [screen.phone]: 'auto 1fr' },
    height: '100dvh',
  },
  bar: {
    display: { default: 'none', [screen.phone]: 'flex' },
    alignItems: 'center',
    gap: space.sm,
    padding: space.sm,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: colour.line,
  },
  sidebar: {
    display: { default: 'grid', [screen.phone]: { default: 'none', ':popover-open': 'grid' } },
    position: { default: 'static', [screen.phone]: 'fixed' },
    inset: { default: 'auto', [screen.phone]: '0 auto 0 0' },
    gridTemplateRows: 'auto 1fr auto',
    gap: space.lg,
    width: { default: 'auto', [screen.phone]: 'min(300px, 85vw)' },
    height: '100%',
    maxHeight: 'none',
    margin: 0,
    padding: space.md,
    overflowY: 'auto',
    backgroundColor: colour.sidebar,
    color: colour.text,
    borderWidth: 0,
    borderInlineEndWidth: 1,
    borderStyle: 'solid',
    borderColor: colour.line,
    transitionProperty: 'transform, display, overlay',
    transitionDuration: motion.calm,
    transitionTimingFunction: motion.enter,
    transitionBehavior: 'allow-discrete',
    transform: {
      default: 'none',
      [screen.phone]: {
        default: 'translateX(-100%)',
        ':popover-open': { default: 'none', '@starting-style': 'translateX(-100%)' },
      },
    },
    '::backdrop': { backgroundColor: colour.scrim },
  },
  brand: { display: 'flex', alignItems: 'center', minHeight: size.touch, paddingInline: space.sm },
  content: { minWidth: 0, overflowY: 'auto' },
  centre: { display: 'grid', placeItems: 'center', minHeight: '100dvh', padding: space.lg },
  name: { margin: 0 },
  card: { display: 'grid', gap: space.lg, width: '100%', maxWidth: '380px' },
})

/** The ground of the whole app, in light and dark. Messages that go away by themselves appear on it. */
export function Canvas({ children }: { children: ReactNode }) {
  return (
    <div {...stylex.props(styles.canvas)}>
      {children}
      <Notices />
    </div>
  )
}

/** Blocks below each other with the usual distance. */
export function Stack({ children }: { children: ReactNode }) {
  return <div {...stylex.props(styles.stack)}>{children}</div>
}

/** Blocks beside each other where they fit, below each other on a phone. */
export function Columns({ children }: { children: ReactNode }) {
  return <div {...stylex.props(styles.columns)}>{children}</div>
}

/** One small block in the middle of the screen, for the pages before the app is open. */
export function CentredCard({ children }: { children: ReactNode }) {
  return (
    <main {...stylex.props(styles.centre)}>
      <title>{__APP_NAME__}</title>
      <div {...stylex.props(styles.card)}>
        <h1 {...stylex.props(styles.name)}>
          <BrandMark />
        </h1>
        {children}
      </div>
    </main>
  )
}

interface FrameProps {
  path: string
  navigation: ReactNode
  profile: ReactNode
  children: ReactNode
}

/** The frame of the app: navigation at the side, on a phone behind a button. */
export function Frame({ path, navigation, profile, children }: FrameProps) {
  const closeAfterMove = useCallback((sidebar: HTMLElement | null) => sidebar?.hidePopover(), [path])
  return (
    <div {...stylex.props(styles.frame)}>
      <header {...stylex.props(styles.bar)}>
        <IconButton icon="menu" label="Open navigation" opensMenu={NAVIGATION_ID} />
        <BrandMark />
      </header>
      <nav id={NAVIGATION_ID} aria-label="App" ref={closeAfterMove} popover="auto" {...stylex.props(styles.sidebar)}>
        <div {...stylex.props(styles.brand)}>
          <BrandMark />
        </div>
        <div>{navigation}</div>
        {profile}
      </nav>
      <div {...stylex.props(styles.content)}>{children}</div>
    </div>
  )
}
