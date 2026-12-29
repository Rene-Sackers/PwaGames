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
const CHECK_TIMEOUT = 20 * 1000
const LAST_CHECK_KEY = 'lastUpdateCheck'

let registration: ServiceWorkerRegistration | undefined

/** An installed app can stay open for weeks, so look for a new version on resume, but at most once an hour. */
export function shouldCheckForUpdate(state: {
  now: number
  lastCheck: number
  visible: boolean
  online: boolean
  pending: boolean
}): boolean {
  return state.visible && state.online && !state.pending && Math.abs(state.now - state.lastCheck) >= CHECK_INTERVAL
}

/** Resolves to true once a new version is downloaded, false if the download fails. */
function installed(worker: ServiceWorker): Promise<boolean> {
  return new Promise((resolve) => {
    const settle = () => {
      if (worker.state !== 'installing') resolve(worker.state !== 'redundant')
    }
    worker.addEventListener('statechange', settle)
    settle()
  })
}

export type UpdateResult = 'ready' | 'current' | 'failed'

/** Looks for a new version now and downloads it. Fails without a connection; the running version stays as it is. */
export async function checkForUpdate(): Promise<UpdateResult> {
  if (update) return 'ready'
  if (!registration) return 'failed'
  // Without an active version this is still the first install, not an update.
  const updating = registration.active !== null
  if (!registration.installing && !registration.waiting) {
    let timer = 0
    try {
      // A weak connection can leave the request hanging for minutes.
      await Promise.race([
        registration.update(),
        new Promise((_, reject) => (timer = window.setTimeout(() => reject(new Error('timeout')), CHECK_TIMEOUT))),
      ])
    } catch {
      return 'failed'
    } finally {
      clearTimeout(timer)
    }
  }
  const downloading = registration.installing
  if (downloading && !(await installed(downloading))) return 'failed'
  // Only a check that worked counts, so without a connection the next occasion tries again.
  createStore('app').set(LAST_CHECK_KEY, Date.now())
  return updating && (downloading || registration.waiting) ? 'ready' : 'current'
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
  const updateSW = registerSW({
    onNeedRefresh() {
      // In the session that first installed the app nothing waits, so only a reload helps.
      update = () => (registration && !registration.waiting ? location.reload() : void updateSW(true))
      notify()
    },
    onRegisteredSW(_url, registered) {
      registration = registered
      checkIfDue()
    },
  })
  let checking = false
  function checkIfDue(): void {
    if (!registration || checking) return
    const lastCheck = Number(createStore('app').get<number>(LAST_CHECK_KEY)) || 0
    const pending = update !== null || !!registration.installing || !!registration.waiting
    const visible = document.visibilityState === 'visible'
    if (!shouldCheckForUpdate({ now: Date.now(), lastCheck, visible, online: navigator.onLine, pending })) return
    checking = true
    void checkForUpdate().then(() => (checking = false))
  }
  document.addEventListener('visibilitychange', checkIfDue)
  addEventListener('online', checkIfDue)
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
