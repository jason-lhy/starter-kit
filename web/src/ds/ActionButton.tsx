import { useState } from 'react'
import { Button, type ButtonKind } from './Button'
import type { IconName } from './Icon'
import { showFailure } from './Notices'

interface ActionButtonProps {
  children: string
  action: () => Promise<unknown>
  kind?: ButtonKind
  icon?: IconName
}

/** A button that runs something on the server. It cannot be pressed twice, and it says why it failed. */
export function ActionButton({ children, action, kind, icon }: ActionButtonProps) {
  const [isRunning, setIsRunning] = useState(false)

  async function run() {
    setIsRunning(true)
    try {
      await action()
    } catch (error) {
      showFailure(error)
    } finally {
      setIsRunning(false)
    }
  }

  return (
    <Button kind={kind} icon={icon} isBusy={isRunning} onPress={() => void run()}>
      {children}
    </Button>
  )
}
