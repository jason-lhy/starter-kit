import * as stylex from '@stylexjs/stylex'
import { colour, size, space, text, weight } from './theme.stylex'

const styles = stylex.create({
  heading: { display: 'grid', gap: space.xs, flex: '1 1 220px', minWidth: 0 },
  title: { margin: 0, fontSize: text.title, fontWeight: weight.title, lineHeight: 1.35, color: colour.text },
  hint: { margin: 0, maxWidth: size.reading, fontSize: text.body, lineHeight: 1.5, color: colour.textFaint },
})

interface HeadingProps {
  title: string
  hint?: string | undefined
  id?: string
}

export function Heading({ title, hint, id }: HeadingProps) {
  return (
    <div {...stylex.props(styles.heading)}>
      <h2 id={id} {...stylex.props(styles.title)}>
        {title}
      </h2>
      {hint && <p {...stylex.props(styles.hint)}>{hint}</p>}
    </div>
  )
}
