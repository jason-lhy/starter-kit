import * as stylex from '@stylexjs/stylex'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Banner } from './Banner'
import { Button } from './Button'
import { space } from './theme.stylex'

const styles = stylex.create({
  form: { display: 'grid', gap: space.lg },
  buttons: { display: 'flex', flexWrap: 'wrap', gap: space.sm },
})

export type FormValues = Record<string, string>

interface FormProps {
  sendLabel: string
  onSend: (values: FormValues) => Promise<void>
  onCancel?: () => void
  children: ReactNode
}

function valuesOf(form: HTMLFormElement): FormValues {
  return Object.fromEntries([...new FormData(form)].map(([name, value]) => [name, String(value)]))
}

/** Fields and one button that sends them. Typed text stays in the fields when sending fails. */
export function Form({ sendLabel, onSend, onCancel, children }: FormProps) {
  const [failure, setFailure] = useState('')
  const [isSending, setIsSending] = useState(false)

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSending) return
    setIsSending(true)
    setFailure('')
    try {
      await onSend(valuesOf(event.currentTarget))
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'This could not be saved. Try again in a moment.')
    } finally {
      setIsSending(false)
    }
  }

  return (
    <form onSubmit={(event) => void send(event)} {...stylex.props(styles.form)}>
      {children}
      {failure && <Banner isFailure>{failure}</Banner>}
      <div {...stylex.props(styles.buttons)}>
        <Button type="submit" kind="main" isBusy={isSending}>
          {sendLabel}
        </Button>
        {onCancel && (
          <Button kind="quiet" onPress={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  )
}
