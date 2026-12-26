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

const CHECK_INTERVAL = 60 * 60 * 1000

/** An installed app can stay open for weeks, so look for a new version on resume, but not every time. */
export function shouldCheckForUpdate(state: {
  now: number
  lastCheck: number
  visible: boolean
  online: boolean
  pending: boolean
}): boolean {
  return state.visible && state.online && !state.pending && state.now - state.lastCheck >= CHECK_INTERVAL
}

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
  let registration: ServiceWorkerRegistration | undefined
  // Registering on page load is the first check.
  let lastCheck = Date.now()
  const updateSW = registerSW({
    onNeedRefresh() {
      // In the session that first installed the app nothing waits, so only a reload helps.
      update = () => (registration && !registration.waiting ? location.reload() : void updateSW(true))
      notify()
    },
    onRegisteredSW(_url, registered) {
      registration = registered
    },
  })
  document.addEventListener('visibilitychange', () => {
    if (!registration) return
    const now = Date.now()
    const pending = update !== null || !!registration.installing || !!registration.waiting
    const visible = document.visibilityState === 'visible'
    if (!shouldCheckForUpdate({ now, lastCheck, visible, online: navigator.onLine, pending })) return
    lastCheck = now
    registration.update().catch(() => {})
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
