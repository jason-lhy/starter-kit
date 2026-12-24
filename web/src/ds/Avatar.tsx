import * as stylex from '@stylexjs/stylex'
import { colour, radius, text, weight } from './theme.stylex'

const styles = stylex.create({
  avatar: {
    display: 'inline-grid',
    placeItems: 'center',
    width: '32px',
    height: '32px',
    flexShrink: 0,
    borderRadius: radius.round,
    backgroundColor: colour.brandSoft,
    color: colour.brand,
    fontSize: text.small,
    fontWeight: weight.title,
  },
})

function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/)
  const letters = [words[0], words.length > 1 ? words.at(-1) : undefined].map((word) => [...(word ?? '')][0] ?? '')
  return letters.join('').toUpperCase()
}

export function Avatar({ name }: { name: string }) {
  return (
    <span aria-hidden="true" {...stylex.props(styles.avatar)}>
      {initialsOf(name)}
    </span>
  )
}
