/// <reference types="vite-plugin-pwa/client" />
import { registerSW } from 'virtual:pwa-register'
import { createStore } from '../core/storage'

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>
}

let installEvent: InstallPromptEvent | null = null
let update: (() => void) | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())

export function initPwa(): void {
  addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    installEvent = event as InstallPromptEvent
    notify()
  })
  addEventListener('appinstalled', () => {
    installEvent = null
    notify()
  })
  const updateSW = registerSW({
    onNeedRefresh() {
      update = () => void updateSW(true)
      notify()
    },
  })
}

/** Called when the install button or update bar may need to appear or disappear. */
export function subscribePwa(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const pendingUpdate = (): (() => void) | null => update

export function installAction(): (() => void) | null {
  const event = installEvent
  if (!event) return null
  return () => {
    // A prompt event can be used only once.
    installEvent = null
    notify()
    void event.prompt()
  }
}

/** iOS has no install prompt; true when a manual hint is useful. */
export function needsIosInstallHint(): boolean {
  const ios = /iP(ad|hone|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  return ios && !(navigator as { standalone?: boolean }).standalone && !matchMedia('(display-mode: standalone)').matches
}

let persisted = false

/** Asks the browser not to evict saved games. */
export function persistStorage(): void {
  if (persisted) return
  persisted = true
  const store = createStore('app')
  if (store.get<boolean>('persistAsked')) return
  store.set('persistAsked', true)
  navigator.storage?.persist?.().catch(() => {})
}
