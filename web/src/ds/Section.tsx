import * as stylex from '@stylexjs/stylex'
import type { ReactNode } from 'react'
import { Heading } from './Heading'
import { colour, radius, screen, space } from './theme.stylex'

const styles = stylex.create({
  section: {
    display: 'grid',
    alignContent: 'start',
    gap: space.lg,
    minWidth: 0,
    padding: { default: space.xl, [screen.phone]: space.lg },
    backgroundColor: colour.surface,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: colour.line,
    borderRadius: radius.block,
  },
  top: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
})

interface SectionProps {
  title: string
  hint?: string
  actions?: ReactNode
  children: ReactNode
}

export function Section({ title, hint, actions, children }: SectionProps) {
  return (
    <section {...stylex.props(styles.section)}>
      <div {...stylex.props(styles.top)}>
        <Heading title={title} hint={hint} />
        {actions}
      </div>
      {children}
    </section>
  )
}
