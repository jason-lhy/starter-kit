import * as stylex from '@stylexjs/stylex'
import { size } from './theme.stylex'

const SHAPES = {
  add: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  menu: 'M4 7h16M4 12h16M4 17h16',
  more: 'M5.5 12a.5 .5 0 1 0 1 0a.5 .5 0 1 0-1 0M11.5 12a.5 .5 0 1 0 1 0a.5 .5 0 1 0-1 0M17.5 12a.5 .5 0 1 0 1 0a.5 .5 0 1 0-1 0',
  back: 'M19 12H5M11 6l-6 6l6 6',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  edit: 'M5 19l1-4l9.500-9.500l3 3L9 18zM13.500 7.500l3 3',
  person: 'M8.5 8a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M5 19.5c1-3.5 3.6-5 7-5s6 1.500 7 5',
  page: 'M6 4h12v16H6zM9 9h6M9 13h6M9 17h3',
  settings: 'M4 8h9M17 8h3M13 8a2 2 0 1 0 4 0a2 2 0 1 0-4 0M4 16h3M11 16h9M7 16a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  lock: 'M6 11h12v8H6zM9 11V8a3 3 0 0 1 6 0v3',
  remove: 'M5 7h14M10 7V4.500h4V7M7 7l1 12.500h8L17 7',
  leave: 'M14 5H6v14h8M11 12h9M17 9l3 3l-3 3',
  theme: 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M12 4v16M12 8l5.5-2M12 12h8M12 16l5.500 2',
  warning: 'M12 4.500L20.500 19h-17zM12 10v4M12 16.500h.01',
} as const

export type IconName = keyof typeof SHAPES

const styles = stylex.create({
  icon: { width: size.icon, height: size.icon, flexShrink: 0 },
})

export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      {...stylex.props(styles.icon)}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={SHAPES[name]} />
    </svg>
  )
}
