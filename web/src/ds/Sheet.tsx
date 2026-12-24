import * as stylex from '@stylexjs/stylex'
import { Fragment, useCallback, useId, useState, type ReactNode } from 'react'
import { ActionButton } from './ActionButton'
import { Button, IconButton } from './Button'
import { Heading } from './Heading'
import { colour, motion, radius, screen, shadow, size, space } from './theme.stylex'

const styles = stylex.create({
  sheet: {
    width: { default: size.sheet, [screen.phone]: '100%' },
    maxWidth: `calc(100vw - 2 * ${space.lg})`,
    maxHeight: '90dvh',
    padding: space.xl,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: colour.line,
    borderRadius: radius.block,
    backgroundColor: colour.raised,
    color: colour.text,
    boxShadow: shadow.raised,
    transitionProperty: 'opacity, transform, display, overlay',
    transitionDuration: motion.calm,
    transitionTimingFunction: motion.enter,
    transitionBehavior: 'allow-discrete',
    '::backdrop': { backgroundColor: colour.scrim },
  },
  open: {
    opacity: { default: 1, '@starting-style': 0 },
    transform: { default: 'none', '@starting-style': 'translateY(12px)' },
  },
  closed: { opacity: 0, transform: 'translateY(12px)' },
  content: { display: 'grid', gap: space.lg },
  top: { display: 'flex', alignItems: 'start', gap: space.md },
  buttons: { display: 'flex', flexWrap: 'wrap', gap: space.sm },
})

interface SheetProps {
  isOpen: boolean
  onClose: () => void
  title: string
  hint?: string
  children: ReactNode
}

function useOpenings(isOpen: boolean): number {
  const [state, setState] = useState({ isOpen, openings: isOpen ? 1 : 0 })
  if (state.isOpen === isOpen) return state.openings
  const next = { isOpen, openings: state.openings + (isOpen ? 1 : 0) }
  setState(next)
  return next.openings
}

/** A dialog. The focus stays in it, Escape closes it, and its content starts afresh each time it opens. */
export function Sheet({ isOpen, onClose, title, hint, children }: SheetProps) {
  const titleId = useId()
  const openings = useOpenings(isOpen)
  const followIsOpen = useCallback(
    (dialog: HTMLDialogElement | null) => {
      if (isOpen) dialog?.showModal()
      else dialog?.close()
    },
    [isOpen],
  )
  return (
    <dialog
      ref={followIsOpen}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => event.target === event.currentTarget && onClose()}
      {...stylex.props(styles.sheet, isOpen ? styles.open : styles.closed)}
    >
      <div {...stylex.props(styles.content)}>
        <div {...stylex.props(styles.top)}>
          <Heading id={titleId} title={title} hint={hint} />
          <IconButton icon="close" label="Close" onPress={onClose} />
        </div>
        {openings > 0 && <Fragment key={openings}>{children}</Fragment>}
      </div>
    </dialog>
  )
}

interface ConfirmSheetProps {
  isOpen: boolean
  onClose: () => void
  title: string
  hint: string
  confirmLabel: string
  onConfirm: () => Promise<unknown>
}

/** Asks before something is lost. The question says what happens, and the button names it. */
export function ConfirmSheet({ isOpen, onClose, title, hint, confirmLabel, onConfirm }: ConfirmSheetProps) {
  async function confirm() {
    await onConfirm()
    onClose()
  }
  return (
    <Sheet isOpen={isOpen} onClose={onClose} title={title} hint={hint}>
      <div {...stylex.props(styles.buttons)}>
        <ActionButton kind="danger" action={confirm}>
          {confirmLabel}
        </ActionButton>
        <Button kind="quiet" onPress={onClose}>
          Cancel
        </Button>
      </div>
    </Sheet>
  )
}
