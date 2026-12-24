import * as stylex from '@stylexjs/stylex'
import type { ReactNode } from 'react'
import { hasMovedInsideApp } from '../platform'
import { colour, motion, screen, size, space, text, weight } from './theme.stylex'

const appear = stylex.keyframes({ from: { opacity: 0, transform: 'translateY(4px)' } })

const styles = stylex.create({
  page: {
    display: 'grid',
    alignContent: 'start',
    gap: space.xl,
    paddingInline: { default: space.xxl, [screen.phone]: space.lg },
    paddingBlock: { default: space.xl, [screen.phone]: space.lg },
  },
  entering: { animationName: appear, animationDuration: motion.calm, animationTimingFunction: motion.enter },
  header: { display: 'grid', gap: space.sm },
  top: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: space.md, minHeight: size.touch },
  title: {
    flex: 1,
    margin: 0,
    fontSize: text.page,
    fontWeight: weight.title,
    lineHeight: 1.25,
    letterSpacing: '-0.01em',
    color: colour.text,
    overflowWrap: 'anywhere',
  },
})

interface PageProps {
  title: string
  actions?: ReactNode
  tabs?: ReactNode
  children: ReactNode
}

/** Every page of the app: one title, its actions, and its content from the same left edge. */
export function Page({ title, actions, tabs, children }: PageProps) {
  return (
    <main {...stylex.props(styles.page, hasMovedInsideApp() && styles.entering)}>
      <title>{`${title} · ${__APP_NAME__}`}</title>
      <header {...stylex.props(styles.header)}>
        <div {...stylex.props(styles.top)}>
          <h1 {...stylex.props(styles.title)}>{title}</h1>
          {actions}
        </div>
        {tabs}
      </header>
      {children}
    </main>
  )
}
