import * as stylex from '@stylexjs/stylex'
import type { ReactNode } from 'react'
import { Heading } from './Heading'
import { Icon, type IconName } from './Icon'
import { colour, radius, space } from './theme.stylex'

const styles = stylex.create({
  nothing: {
    display: 'grid',
    justifyItems: 'start',
    gap: space.lg,
    padding: space.xl,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colour.line,
    borderRadius: radius.block,
    color: colour.textFaint,
  },
})

interface NothingProps {
  icon: IconName
  title: string
  hint: string
  action?: ReactNode
}

/** A place that is still empty: says what belongs here and offers the first step. */
export function Nothing({ icon, title, hint, action }: NothingProps) {
  return (
    <div {...stylex.props(styles.nothing)}>
      <Icon name={icon} />
      <Heading title={title} hint={hint} />
      {action}
    </div>
  )
}
