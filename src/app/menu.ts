import { createStore } from '../core/storage'
import { games } from '../games/registry'
import { button, el, icon, iconButton } from './dom'
import { SETTINGS_ICON } from './icons'
import { installAction, pendingUpdate, subscribePwa } from './pwa'
import { navigate } from './router'
import type { Screen } from './screen'

export function menuScreen(root: HTMLElement): Screen {
  const cards = games.map((game) => {
    const summary = game.savedGameSummary(createStore(game.id))
    return el(
      'li',
      {},
      button(
        'card',
        () => navigate(`play/${game.id}`),
        el('span', { class: 'card__icon' }, icon(game.icon)),
        el('span', { class: 'card__body' },
          el('span', { class: 'card__name' }, game.name),
          el('span', { class: 'card__description' }, game.description),
        ),
        summary
          ? el('span', { class: 'card__saved' }, el('strong', {}, 'Continue'), el('span', {}, summary))
          : null,
      ),
    )
  })

  const updateSlot = el('div', { class: 'menu__update', role: 'status' })
  const installSlot = el('div', { class: 'menu__install' })
  const refresh = () => {
    const update = pendingUpdate()
    if (!update) updateSlot.replaceChildren()
    else if (!updateSlot.firstChild) {
      updateSlot.append(
        el('div', { class: 'update-bar' }, el('span', {}, 'Update available'), button('btn btn--primary', update, 'Reload')),
      )
    }
    const install = installAction()
    if (!install) installSlot.replaceChildren()
    else installSlot.replaceChildren(button('btn', install, 'Install app'))
  }
  refresh()
  const unsubscribe = subscribePwa(refresh)

  root.append(
    el(
      'main',
      { class: 'page menu' },
      updateSlot,
      el('header', { class: 'menu__header' },
        el('h1', { class: 'menu__title', tabindex: '-1' }, 'PwaGames'),
        iconButton('Settings', SETTINGS_ICON, () => navigate('settings')),
      ),
      el('ul', { class: 'cards' }, ...cards),
      installSlot,
    ),
  )
  document.title = 'PwaGames'
  return { unmount: unsubscribe }
}
