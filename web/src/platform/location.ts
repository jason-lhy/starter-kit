import { useSyncExternalStore } from 'react'

const listeners = new Set<() => void>()
let hasMoved = false

function announceMove(): void {
  hasMoved = true
  listeners.forEach((listener) => listener())
}

function listen(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener('popstate', announceMove)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener('popstate', announceMove)
  }
}

export function usePath(): string {
  return useSyncExternalStore(listen, () => location.pathname)
}

export function hasMovedInsideApp(): boolean {
  return hasMoved
}

export function goTo(path: string): void {
  if (path === location.pathname) return
  history.pushState(null, '', path)
  scrollTo(0, 0)
  announceMove()
}

export function takeQueryValue(name: string): string | null {
  const url = new URL(location.href)
  const value = url.searchParams.get(name)
  if (value === null) return null
  url.searchParams.delete(name)
  history.replaceState(null, '', url)
  return value
}

export function openSignIn(): void {
  location.assign(`/auth/sign-in?to=${encodeURIComponent(location.pathname)}`)
}

export function reloadApp(): void {
  location.reload()
}
