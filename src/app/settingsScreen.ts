import type { GameDefinition } from '../core/game'
import { createSettings, type ChoiceSetting, type SettingGroup, type SettingsStore, type ToggleSetting } from '../core/settings'
import { createStore } from '../core/storage'
import { THEMES, type ThemeChoice } from '../core/theme'
import { games } from '../games/registry'
import { choose } from './dialog'
import { button, el, icon, iconButton } from './dom'
import { BACK_ICON, NEXT_ICON } from './icons'
import { checkForUpdate, needsIosInstallHint, pendingUpdate, subscribePwa } from './pwa'
import { goBack, navigate } from './router'
import type { Screen } from './screen'
import { getThemeChoice, setThemeChoice } from './theme'

/** Re-reads a control's value from its store, after a reset. */
type Refresh = () => void

function toggleRow(settings: SettingsStore, setting: ToggleSetting, refreshers: Refresh[]): HTMLElement {
  const state = el('span', { class: 'switch', 'aria-hidden': 'true' })
  const row = button(
    'row toggle',
    () => {
      settings.set(setting.key, !settings.toggle(setting.key))
      refresh()
    },
    el('span', { class: 'row__text' },
      el('span', { class: 'row__label' }, setting.label),
      setting.description ? el('span', { class: 'row__description' }, setting.description) : null,
    ),
    state,
  )
  row.setAttribute('role', 'switch')
  const refresh = () => {
    const on = settings.toggle(setting.key)
    row.setAttribute('aria-checked', String(on))
    state.textContent = on ? '✓ On' : 'Off'
  }
  refresh()
  refreshers.push(refresh)
  return row
}

function choiceRow(settings: SettingsStore, setting: ChoiceSetting, refreshers: Refresh[]): HTMLElement {
  const detailed = setting.options.some((o) => o.description)
  const inputs: HTMLInputElement[] = []
  const options = setting.options.map((option) => {
    const input = el('input', { type: 'radio', class: 'choice__input', name: setting.key, value: option.value })
    input.addEventListener('change', () => settings.set(setting.key, option.value))
    inputs.push(input)
    return el('label', { class: 'choice__option' },
      input,
      el('span', { class: 'choice__face' },
        el('span', { class: 'choice__label' }, option.label),
        option.description ? el('span', { class: 'row__description' }, option.description) : null,
      ),
    )
  })
  const refresh = () => inputs.forEach((input) => (input.checked = input.value === settings.choice(setting.key)))
  refresh()
  refreshers.push(refresh)
  return el('fieldset', { class: 'row choice' },
    el('legend', { class: 'row__label' }, setting.label),
    setting.description ? el('p', { class: 'row__description' }, setting.description) : null,
    el('div', { class: detailed ? 'choice__list' : 'choice__segments' }, ...options),
  )
}

function renderGroup(settings: SettingsStore, group: SettingGroup, refreshers: Refresh[]): HTMLElement {
  return el('section', { class: 'section' },
    el('h2', { class: 'section__title' }, group.title),
    el('div', { class: 'group' },
      ...group.settings.map((s) => (s.type === 'toggle' ? toggleRow(settings, s, refreshers) : choiceRow(settings, s, refreshers))),
    ),
  )
}

/** A miniature board in the theme's own colours: given, peers, same number, selected, mistake. */
function swatch(theme: string): HTMLElement {
  const cell = (kind: string, text: string) => el('span', { class: `swatch__cell swatch__cell--${kind}` }, text)
  return el('span', { class: 'swatch', 'data-theme': theme },
    cell('given', '5'), cell('peer', ''), cell('entered', '3'),
    cell('selected', '8'), cell('same', '8'), cell('error', '3'),
  )
}

function themePicker(refreshers: Refresh[]): HTMLElement {
  const choices: { id: ThemeChoice; name: string; description: string }[] = [
    { id: 'auto', name: 'Automatic', description: 'Follows this device' },
    ...THEMES,
  ]
  const inputs: HTMLInputElement[] = []
  const cards = choices.map((theme) => {
    const input = el('input', { type: 'radio', class: 'choice__input', name: 'theme', value: theme.id })
    input.addEventListener('change', () => setThemeChoice(theme.id))
    inputs.push(input)
    const preview =
      theme.id === 'auto'
        ? el('span', { class: 'theme__preview theme__preview--split', 'aria-hidden': 'true' }, swatch('light'), swatch('dark'))
        : el('span', { class: 'theme__preview', 'aria-hidden': 'true' }, swatch(theme.id))
    return el('label', { class: 'theme' },
      input,
      el('span', { class: 'theme__face' },
        preview,
        el('span', { class: 'theme__name' }, theme.name),
        el('span', { class: 'theme__description' }, theme.description),
      ),
    )
  })
  const refresh = () => inputs.forEach((input) => (input.checked = input.value === getThemeChoice()))
  refresh()
  refreshers.push(refresh)
  return el('fieldset', { class: 'section themes' },
    el('legend', { class: 'section__title' }, 'Theme'),
    el('div', { class: 'themes__grid' }, ...cards),
  )
}

const UPDATE_STATUS = {
  idle: 'The app also checks by itself, at most once an hour.',
  checking: 'Checking…',
  ready: 'A new version is ready.',
  current: 'You have the latest version.',
  failed: 'Could not check. Try again when you are online.',
}

function updateSection(): { element: HTMLElement; destroy(): void } {
  let busy = false
  const status = el('span', { class: 'row__description', role: 'status' }, UPDATE_STATUS.idle)
  const check = async () => {
    if (busy) return
    busy = true
    status.textContent = UPDATE_STATUS.checking
    const result = await checkForUpdate()
    status.textContent = UPDATE_STATUS[result]
    busy = false
  }
  const row = button('row link', () => void check(),
    el('span', { class: 'row__text' }, el('span', { class: 'row__label' }, 'Check for updates'), status),
  )
  const slot = el('div', {})
  const refresh = () => {
    const update = pendingUpdate()
    slot.replaceChildren(
      update
        ? el('div', { class: 'update-bar', role: 'status' }, el('span', {}, 'Update available'), button('btn btn--primary', update, 'Reload'))
        : el('div', { class: 'group' }, row),
    )
  }
  refresh()
  return {
    element: el('section', { class: 'section' }, el('h2', { class: 'section__title' }, 'Updates'), slot),
    destroy: subscribePwa(refresh),
  }
}

export function settingsScreen(root: HTMLElement, game: GameDefinition | null): Screen {
  let alive = true
  const refreshers: Refresh[] = []
  const settings = game ? createSettings(createStore(game.id), game.settings) : null
  const title = game ? `${game.name} settings` : 'Settings'

  const reset = async () => {
    const answer = await choose({
      title: 'Reset to defaults?',
      message: game ? `The ${game.name} settings go back to their defaults. Saved games are kept.` : 'The theme goes back to Automatic.',
      options: [{ id: 'reset', label: 'Reset', primary: true }],
      cancelLabel: 'Cancel',
    })
    if (answer !== 'reset' || !alive) return
    if (settings) settings.reset()
    else setThemeChoice('auto')
    refreshers.forEach((refresh) => refresh())
  }

  const updates = game || !('serviceWorker' in navigator) ? null : updateSection()

  const gameLinks = game
    ? null
    : el('section', { class: 'section' },
        el('h2', { class: 'section__title' }, 'Games'),
        el('div', { class: 'group' },
          ...games
            .filter((g) => g.settings.length)
            .map((g) =>
              button('row link', () => navigate(`settings/${g.id}`),
                el('span', { class: 'row__label' }, `${g.name} settings`),
                icon(NEXT_ICON),
              ),
            ),
        ),
      )

  root.append(
    el(
      'main',
      { class: 'page settings' },
      el('header', { class: 'settings__header' },
        iconButton('Back', BACK_ICON, () => goBack(game ? `play/${game.id}` : '')),
        el('h1', { class: 'settings__title', tabindex: '-1' }, title),
      ),
      ...(game && settings ? game.settings.map((group) => renderGroup(settings, group, refreshers)) : []),
      themePicker(refreshers),
      gameLinks,
      updates?.element ?? null,
      needsIosInstallHint()
        ? el('p', { class: 'hint' }, 'To install: tap the Share button, then “Add to Home Screen”.')
        : null,
      el('footer', { class: 'settings__footer' },
        button('btn', () => void reset(), game ? 'Reset to defaults' : 'Reset theme to default'),
        el('p', { class: 'muted' }, `PwaGames ${__APP_VERSION__}`),
      ),
    ),
  )
  document.title = `${title} – PwaGames`
  return {
    unmount() {
      alive = false
      updates?.destroy()
    },
  }
}
