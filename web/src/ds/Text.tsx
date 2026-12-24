import * as stylex from '@stylexjs/stylex'
import type { ReactNode } from 'react'
import { colour, size, text, weight } from './theme.stylex'

const styles = stylex.create({
  text: {
    margin: 0,
    maxWidth: size.reading,
    fontSize: text.body,
    fontWeight: weight.normal,
    lineHeight: 1.6,
    color: colour.textSoft,
    overflowWrap: 'anywhere',
  },
  asWritten: { whiteSpace: 'pre-wrap' },
})

/** Running text. With `asWritten`, line breaks that a person typed stay. */
export function Text({ children, asWritten = false }: { children: ReactNode; asWritten?: boolean }) {
  return <p {...stylex.props(styles.text, asWritten && styles.asWritten)}>{children}</p>
}
