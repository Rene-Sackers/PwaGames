import type { GameContext, GameDefinition, GameInstance } from '../core/game'
import { createSettings } from '../core/settings'
import { createStore } from '../core/storage'
import { choose } from './dialog'
import { el, iconButton } from './dom'
import { BACK_ICON, SETTINGS_ICON } from './icons'
import { persistStorage } from './pwa'
import { navigate, returnTo } from './router'
import type { Screen } from './screen'

export function gameScreen(root: HTMLElement, game: GameDefinition): Screen {
  let alive = true
  let instance: GameInstance | null = null
  const store = createStore(game.id)

  const subtitle = el('p', { class: 'game__subtitle' })
  const actions = el('div', { class: 'game__actions' })
  const host = el('div', { class: 'game-host' })
  const openSettings = () => navigate(`settings/${game.id}`)
  const exitToMenu = () => returnTo('')

  root.append(
    el(
      'main',
      { class: 'game' },
      el('header', { class: 'game__header' },
        iconButton('Back to menu', BACK_ICON, exitToMenu),
        el('div', { class: 'game__titles' }, el('h1', { class: 'game__name', tabindex: '-1' }, game.name), subtitle),
        actions,
        iconButton('Settings', SETTINGS_ICON, openSettings),
      ),
      host,
    ),
  )
  document.title = `${game.name} – PwaGames`

  // Once the screen is gone, late calls from the game do nothing.
  const context: GameContext = {
    store,
    settings: createSettings(store, game.settings),
    setSubtitle(text) {
      if (alive && subtitle.textContent !== text) subtitle.textContent = text
    },
    setHeaderActions(list) {
      if (!alive) return
      actions.replaceChildren(
        ...list.map((action) => {
          const node = iconButton(action.label, action.icon, () => action.onSelect())
          node.dataset.action = action.id
          return node
        }),
      )
    },
    choose: (dialog) => (alive ? choose(dialog) : new Promise(() => {})),
    openSettings: () => alive && openSettings(),
    exitToMenu: () => alive && exitToMenu(),
  }

  game
    .load()
    .then((module) => {
      if (!alive) return
      instance = module.mount(host, context)
      persistStorage()
    })
    .catch((error: unknown) => {
      console.error(error)
      if (alive) host.replaceChildren(el('p', { class: 'game__failed', role: 'alert' }, 'This game could not be loaded. Go back and try again.'))
    })

  return {
    unmount() {
      alive = false
      instance?.unmount()
    },
  }
}
