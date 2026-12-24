import * as stylex from '@stylexjs/stylex'
import { useSyncExternalStore } from 'react'
import { IconButton } from './Button'
import { Icon } from './Icon'
import { colour, layer, motion, radius, shadow, space, text } from './theme.stylex'

interface Notice {
  id: number
  text: string
  isFailure: boolean
}

const LIFETIME = 5_000

let notices: Notice[] = []
let lastId = 0
const listeners = new Set<() => void>()

function replaceNotices(next: Notice[]): void {
  notices = next
  listeners.forEach((listener) => listener())
}

function closeNotice(id: number): void {
  replaceNotices(notices.filter((notice) => notice.id !== id))
}

function add(text: string, isFailure: boolean): number {
  lastId += 1
  replaceNotices([...notices.filter((notice) => notice.text !== text), { id: lastId, text, isFailure }])
  return lastId
}

export function showSuccess(text: string): void {
  const id = add(text, false)
  setTimeout(() => closeNotice(id), LIFETIME)
}

export function showFailure(error: unknown): void {
  add(error instanceof Error ? error.message : 'Something went wrong. Try again in a moment.', true)
}

function listen(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const appear = stylex.keyframes({ from: { opacity: 0, transform: 'translateY(8px)' } })

const styles = stylex.create({
  stack: {
    position: 'fixed',
    insetInlineEnd: space.lg,
    bottom: space.lg,
    zIndex: layer.notice,
    display: 'grid',
    gap: space.sm,
    maxWidth: `calc(100vw - 2 * ${space.lg})`,
  },
  notice: {
    display: 'flex',
    alignItems: 'center',
    gap: space.sm,
    paddingInlineStart: space.md,
    paddingBlock: space.xs,
    borderRadius: radius.block,
    backgroundColor: colour.raised,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: colour.line,
    boxShadow: shadow.raised,
    color: colour.success,
    animationName: appear,
    animationDuration: motion.calm,
    animationTimingFunction: motion.enter,
  },
  failure: { color: colour.danger },
  words: { flex: 1, maxWidth: '360px', fontSize: text.body, color: colour.text },
})

/** The one place on the screen that says that something worked or failed. */
export function Notices() {
  const shown = useSyncExternalStore(listen, () => notices)
  return (
    <div role="status" {...stylex.props(styles.stack)}>
      {shown.map((notice) => (
        <div key={notice.id} {...stylex.props(styles.notice, notice.isFailure && styles.failure)}>
          <Icon name={notice.isFailure ? 'warning' : 'check'} />
          <span {...stylex.props(styles.words)}>{notice.text}</span>
          <IconButton icon="close" label="Close this message" onPress={() => closeNotice(notice.id)} />
        </div>
      ))}
    </div>
  )
}
