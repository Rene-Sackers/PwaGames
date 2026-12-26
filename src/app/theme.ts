import { createStore } from '../core/storage'
import { THEMES, type ThemeChoice, type ThemeId, type ThemeInfo } from '../core/theme'

// The inline script in index.html repeats this resolution to avoid a flash before first paint.
const store = createStore('app')
const KEY = 'theme'
const QUERIES = ['(monochrome)', '(update: slow) and (color)', '(prefers-color-scheme: dark)'] as const

export function getThemeChoice(): ThemeChoice {
  const saved = store.get<string>(KEY)
  return THEMES.some((t) => t.id === saved) ? (saved as ThemeId) : 'auto'
}

export function resolveTheme(choice: ThemeChoice = getThemeChoice()): ThemeInfo {
  let id: ThemeId
  if (choice !== 'auto') id = choice
  else if (matchMedia(QUERIES[0]).matches) id = 'eink-mono'
  else if (matchMedia(QUERIES[1]).matches) id = 'eink-color'
  else id = matchMedia(QUERIES[2]).matches ? 'dark' : 'light'
  return THEMES.find((t) => t.id === id)!
}

export function applyTheme(): void {
  const theme = resolveTheme()
  const root = document.documentElement
  root.setAttribute('data-theme', theme.id)
  root.toggleAttribute('data-eink', theme.eink)
  root.style.colorScheme = theme.dark ? 'dark' : 'light'
  root.style.background = theme.background
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.background)
}

export function setThemeChoice(choice: ThemeChoice): void {
  if (choice === 'auto') store.remove(KEY)
  else store.set(KEY, choice)
  applyTheme()
}

/** Applies the saved theme and keeps following the device while the choice is `auto`. */
export function initTheme(): void {
  applyTheme()
  for (const query of QUERIES) {
    const list = matchMedia(query)
    // Safari before 14 only has addListener.
    if (list.addEventListener) list.addEventListener('change', applyTheme)
    else list.addListener(applyTheme)
  }
}
