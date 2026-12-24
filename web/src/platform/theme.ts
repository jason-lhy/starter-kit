import { useSyncExternalStore } from 'react'
import { removeStored, writeStored } from './storage'

export type ThemeChoice = 'light' | 'dark' | 'system'

const STORAGE_KEY = 'app-theme'
const listeners = new Set<() => void>()

function readTheme(): ThemeChoice {
  const chosen = document.documentElement.dataset.theme
  return chosen === 'light' || chosen === 'dark' ? chosen : 'system'
}

function listen(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useTheme(): ThemeChoice {
  return useSyncExternalStore(listen, readTheme)
}

export function chooseTheme(choice: ThemeChoice): void {
  if (choice === 'system') {
    delete document.documentElement.dataset.theme
    removeStored(STORAGE_KEY)
  } else {
    document.documentElement.dataset.theme = choice
    writeStored(STORAGE_KEY, choice)
  }
  listeners.forEach((listener) => listener())
}
