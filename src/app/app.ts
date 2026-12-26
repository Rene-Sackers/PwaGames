import { games } from '../games/registry'
import { dismissDialog } from './dialog'
import { gameScreen } from './gameScreen'
import { menuScreen } from './menu'
import { initPwa } from './pwa'
import { replace, startRouter } from './router'
import type { Screen } from './screen'
import { settingsScreen } from './settingsScreen'
import { initTheme } from './theme'

export function startApp(root: HTMLElement): void {
  let screen: Screen | null = null

  const show = (path: string) => {
    const [page, id, ...rest] = path.split('/')
    const game = games.find((g) => g.id === id)
    const known =
      rest.length === 0 &&
      (path === '' || (page === 'play' && !!game) || (page === 'settings' && (id === undefined || !!game)))
    if (!known) return replace('')

    const first = screen === null
    screen?.unmount()
    dismissDialog()
    root.replaceChildren()
    scrollTo(0, 0)
    if (page === 'play') screen = gameScreen(root, game!)
    else if (page === 'settings') screen = settingsScreen(root, game ?? null)
    else screen = menuScreen(root)
    // Screen readers start at the new heading.
    if (!first) root.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
  }

  initTheme()
  initPwa()
  startRouter(show)
}
