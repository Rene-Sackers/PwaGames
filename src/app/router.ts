/** Hash router: works from any sub-path and needs no server rewrites. */
interface HistoryState {
  depth: number
  /** Path of the entry below this one. */
  previous: string
}

let onRoute: (path: string) => void = () => {}
let current: string | null = null

const currentPath = () => location.hash.replace(/^#\/?/, '').replace(/\/+$/, '')
const state = (): HistoryState | null => history.state as HistoryState | null

function sync(): void {
  const path = currentPath()
  if (path === current) return
  // An entry without state was typed or linked by hand: record where it came from.
  if (!state()) history.replaceState({ depth: current === null ? 0 : 1, previous: current ?? '' }, '')
  current = path
  onRoute(path)
}

export function startRouter(listener: (path: string) => void): void {
  onRoute = listener
  history.scrollRestoration = 'manual'
  addEventListener('popstate', sync)
  addEventListener('hashchange', sync)
  sync()
}

export function navigate(path: string): void {
  if (path === current) return
  history.pushState({ depth: (state()?.depth ?? 0) + 1, previous: current ?? '' }, '', `#/${path}`)
  sync()
}

/** Goes back within the app; on a deep link with nothing behind it, replaces with `fallback`. */
export function goBack(fallback: string): void {
  if ((state()?.depth ?? 0) > 0) history.back()
  else replace(fallback)
}

/** Returns to `path`: through history when it is directly below, so back does not loop. */
export function returnTo(path: string): void {
  if ((state()?.depth ?? 0) > 0 && state()!.previous === path) history.back()
  else replace(path)
}

export function replace(path: string): void {
  history.replaceState({ depth: state()?.depth ?? 0, previous: state()?.previous ?? '' }, '', `#/${path}`)
  sync()
}
