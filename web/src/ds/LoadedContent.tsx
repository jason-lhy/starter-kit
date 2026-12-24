import * as stylex from '@stylexjs/stylex'
import type { ReactNode } from 'react'
import { Banner } from './Banner'
import { ActionButton } from './ActionButton'
import { colour, motion, space, text } from './theme.stylex'

const appear = stylex.keyframes({ from: { opacity: 0 } })

const styles = stylex.create({
  loading: {
    margin: 0,
    paddingBlock: space.lg,
    fontSize: text.body,
    color: colour.textFaint,
    animationName: appear,
    animationDuration: motion.calm,
    animationDelay: '300ms',
    animationFillMode: 'backwards',
  },
  content: { display: 'grid', gap: space.lg, minWidth: 0 },
})

interface Loading<Data> {
  data: Data | undefined
  error: Error | null
  refetch: () => Promise<unknown>
}

interface LoadedContentProps<Data> {
  from: Loading<Data>
  nothing?: ReactNode
  children: (data: Data) => ReactNode
}

/** Shows "loading", "could not load" and "nothing here" as three different things. Every list goes through it. */
export function LoadedContent<Data>({ from, nothing, children }: LoadedContentProps<Data>) {
  const tryAgain = <ActionButton action={from.refetch}>Try again</ActionButton>
  if (from.data === undefined) {
    if (!from.error) return <p {...stylex.props(styles.loading)}>Loading…</p>
    return (
      <Banner isFailure actions={tryAgain}>
        {`This could not be loaded. ${from.error.message}`}
      </Banner>
    )
  }
  const isEmpty = Array.isArray(from.data) && from.data.length === 0
  return (
    <div {...stylex.props(styles.content)}>
      {from.error && (
        <Banner isFailure actions={tryAgain}>
          {`This may be out of date. ${from.error.message}`}
        </Banner>
      )}
      {isEmpty && nothing ? nothing : children(from.data)}
    </div>
  )
}
