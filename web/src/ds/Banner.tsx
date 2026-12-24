import * as stylex from '@stylexjs/stylex'
import type { ReactNode } from 'react'
import { Icon } from './Icon'
import { colour, radius, space, text } from './theme.stylex'

const styles = stylex.create({
  banner: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.control,
    backgroundColor: colour.brandSoft,
    color: colour.text,
    fontSize: text.body,
    lineHeight: 1.5,
  },
  failure: { backgroundColor: colour.dangerSoft, color: colour.danger },
  words: { flex: 1, minWidth: '200px' },
})

interface BannerProps {
  isFailure?: boolean
  actions?: ReactNode
  children: string
}

/** A message that belongs to one place of a page and stays there. */
export function Banner({ isFailure = false, actions, children }: BannerProps) {
  return (
    <div role={isFailure ? 'alert' : 'status'} {...stylex.props(styles.banner, isFailure && styles.failure)}>
      {isFailure && <Icon name="warning" />}
      <span {...stylex.props(styles.words)}>{children}</span>
      {actions}
    </div>
  )
}
