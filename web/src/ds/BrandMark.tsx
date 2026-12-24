import * as stylex from '@stylexjs/stylex'
import { colour, space, text, weight } from './theme.stylex'

const styles = stylex.create({
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: space.sm,
    minWidth: 0,
    fontSize: text.title,
    fontWeight: weight.title,
    color: colour.text,
  },
  picture: { width: '28px', height: '28px', flexShrink: 0 },
  name: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
})

/** Logo and name of the app. Both come from app.config.json. */
export function BrandMark() {
  return (
    <span {...stylex.props(styles.brand)}>
      <img src="/icon.svg" alt="" {...stylex.props(styles.picture)} />
      <span {...stylex.props(styles.name)}>{__APP_NAME__}</span>
    </span>
  )
}
