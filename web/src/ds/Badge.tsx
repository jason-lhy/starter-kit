import * as stylex from '@stylexjs/stylex'
import { colour, radius, space, text, weight } from './theme.stylex'

const styles = stylex.create({
  badge: {
    display: 'inline-flex',
    justifySelf: 'start',
    alignItems: 'center',
    paddingInline: space.sm,
    paddingBlock: '2px',
    borderRadius: radius.round,
    fontSize: text.small,
    fontWeight: weight.strong,
    whiteSpace: 'nowrap',
  },
})

const tones = stylex.create({
  calm: { backgroundColor: colour.hover, color: colour.textSoft },
  brand: { backgroundColor: colour.brandSoft, color: colour.brand },
  good: { backgroundColor: colour.successSoft, color: colour.success },
  bad: { backgroundColor: colour.dangerSoft, color: colour.danger },
})

export function Badge({ children, tone = 'calm' }: { children: string; tone?: keyof typeof tones }) {
  return <span {...stylex.props(styles.badge, tones[tone])}>{children}</span>
}
