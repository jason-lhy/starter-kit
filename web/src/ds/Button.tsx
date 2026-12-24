import * as stylex from '@stylexjs/stylex'
import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icon'
import { colour, motion, radius, screen, size, space, text, weight } from './theme.stylex'

const styles = stylex.create({
  button: {
    display: 'inline-flex',
    justifySelf: 'start',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    minHeight: { default: size.control, [screen.phone]: size.touch },
    paddingInline: space.lg,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'transparent',
    borderRadius: radius.control,
    fontSize: text.body,
    fontWeight: weight.strong,
    lineHeight: 1.2,
    textDecoration: 'none',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    transitionProperty: 'background-color, border-color, transform',
    transitionDuration: motion.quick,
    transitionTimingFunction: motion.leave,
    transform: { default: null, ':active': 'scale(0.98)' },
  },
  onlyIcon: {
    paddingInline: 0,
    width: { default: size.control, [screen.phone]: size.touch },
  },
  busy: { cursor: 'progress', transform: 'none' },
})

const busyLooks = stylex.create({
  main: { filter: 'saturate(0.5)' },
  danger: { filter: 'saturate(0.5)' },
  plain: { opacity: 0.6 },
  quiet: { opacity: 0.6 },
})

const kinds = stylex.create({
  main: {
    backgroundColor: { default: colour.brandFill, ':hover': colour.brandFillHover },
    color: colour.onFill,
  },
  plain: {
    backgroundColor: { default: colour.surface, ':hover': colour.hover },
    borderColor: colour.line,
    color: colour.text,
  },
  quiet: {
    backgroundColor: { default: 'transparent', ':hover': colour.hover },
    color: colour.textSoft,
  },
  danger: {
    backgroundColor: { default: colour.dangerFill, ':hover': colour.dangerFillHover },
    color: colour.onFill,
  },
})

export type ButtonKind = keyof typeof kinds

interface Look {
  kind?: ButtonKind
  icon?: IconName
}

function contentOf(label: ReactNode, icon: IconName | undefined) {
  return (
    <>
      {icon && <Icon name={icon} />}
      {label}
    </>
  )
}

interface ButtonProps extends Look {
  children: string
  onPress?: () => void
  type?: 'button' | 'submit'
  isBusy?: boolean
}

export function Button({ children, onPress, type = 'button', isBusy = false, kind = 'plain', icon }: ButtonProps) {
  return (
    <button
      type={type}
      aria-disabled={isBusy}
      onClick={(event) => (isBusy ? event.preventDefault() : onPress?.())}
      {...stylex.props(styles.button, kinds[kind], isBusy && styles.busy, isBusy && busyLooks[kind])}
    >
      {contentOf(children, icon)}
    </button>
  )
}

interface IconButtonProps {
  icon: IconName
  label: string
  onPress?: () => void
  opensMenu?: string
}

export function IconButton({ icon, label, onPress, opensMenu }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      popoverTarget={opensMenu}
      onClick={onPress}
      {...stylex.props(styles.button, kinds.quiet, styles.onlyIcon)}
    >
      <Icon name={icon} />
    </button>
  )
}
