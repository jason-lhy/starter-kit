import * as stylex from '@stylexjs/stylex'
import { useState, type ReactNode } from 'react'
import { colour, motion, space, text, weight } from './theme.stylex'

const growIn = stylex.keyframes({ from: { opacity: 0, transform: 'translateY(-6px)' } })
const fadeOut = stylex.keyframes({ to: { opacity: 0, transform: 'translateX(12px)' } })

const styles = stylex.create({
  list: { margin: 0, padding: 0, listStyle: 'none' },
  row: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.md,
    minHeight: '56px',
    paddingBlock: space.sm,
    borderTopWidth: { default: 1, ':first-child': 0 },
    borderTopStyle: 'solid',
    borderTopColor: colour.line,
  },
  added: { animationName: growIn, animationDuration: motion.calm, animationTimingFunction: motion.enter },
  removed: {
    animationName: fadeOut,
    animationDuration: motion.calm,
    animationTimingFunction: motion.leave,
    animationFillMode: 'forwards',
    pointerEvents: 'none',
  },
  words: { display: 'grid', flex: 1, minWidth: '110px', gap: '2px' },
  title: { fontSize: text.body, fontWeight: weight.strong, color: colour.text, overflowWrap: 'anywhere' },
  details: {
    overflow: 'hidden',
    fontSize: text.small,
    color: colour.textFaint,
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  actions: { display: 'flex', alignItems: 'center', gap: space.sm },
})

export interface DataRow {
  key: string
  start?: ReactNode
  title: ReactNode
  details?: string
  actions?: ReactNode
}

type Change = 'none' | 'added' | 'removed'
type ShownRow = DataRow & { change: Change }

function mergeRows(shown: ShownRow[], rows: DataRow[]): ShownRow[] {
  const changes = new Map(shown.map((row) => [row.key, row.change]))
  const keys = new Set(rows.map((row) => row.key))
  const merged: ShownRow[] = rows.map((row) => ({
    ...row,
    change: changes.get(row.key) === 'none' ? 'none' : 'added',
  }))
  shown.forEach((row, index) => {
    if (!keys.has(row.key)) merged.splice(index, 0, { ...row, change: 'removed' })
  })
  return merged
}

/** Rows with a title, details and actions. A new row comes in and a deleted one leaves, so that both are noticed. */
export function DataList({ label, rows }: { label: string; rows: DataRow[] }) {
  const [latest, setLatest] = useState(rows)
  const [shown, setShown] = useState<ShownRow[]>(() => rows.map((row) => ({ ...row, change: 'none' })))
  if (rows !== latest) {
    setLatest(rows)
    setShown(mergeRows(shown, rows))
  }

  return (
    <ul aria-label={label} {...stylex.props(styles.list)}>
      {shown.map((row) => (
        <li
          key={row.key}
          inert={row.change === 'removed'}
          onAnimationEnd={() => row.change === 'removed' && setShown(shown.filter((other) => other.key !== row.key))}
          {...stylex.props(
            styles.row,
            row.change === 'added' && styles.added,
            row.change === 'removed' && styles.removed,
          )}
        >
          {row.start}
          <span {...stylex.props(styles.words)}>
            <span {...stylex.props(styles.title)}>{row.title}</span>
            {row.details && <span {...stylex.props(styles.details)}>{row.details}</span>}
          </span>
          {row.actions && <span {...stylex.props(styles.actions)}>{row.actions}</span>}
        </li>
      ))}
    </ul>
  )
}
