import type { SettingGroup, SettingsStore } from './settings'
import type { KeyValueStore } from './storage'

/** What the main menu knows about a game. Must stay light: the game itself is loaded lazily. */
export interface GameDefinition {
  /** Stable id: used in the URL (#/play/<id>) and as the storage scope. */
  id: string
  name: string
  description: string
  /** Inline SVG markup using `currentColor`, so it follows the theme. */
  icon: string
  settings: readonly SettingGroup[]
  /** Short text for the menu when a game is in progress ("Hard, 42% filled"), else null. */
  savedGameSummary(store: KeyValueStore): string | null
  load(): Promise<GameModule>
}

export interface GameModule {
  /** Renders the game into an empty host element that fills the area below the header. */
  mount(host: HTMLElement, context: GameContext): GameInstance
}

export interface GameInstance {
  /** Must save state and remove every listener and timer. */
  unmount(): void
}

export interface HeaderAction {
  id: string
  label: string
  /** Inline SVG using `currentColor`. */
  icon: string
  onSelect(): void
}

export interface GameContext {
  store: KeyValueStore
  settings: SettingsStore
  /** Text next to the game name in the header, e.g. the difficulty. */
  setSubtitle(text: string): void
  /** Buttons at the right side of the header, before the settings button. */
  setHeaderActions(actions: readonly HeaderAction[]): void
  /** Static modal dialog. Resolves with the chosen option id, or null when dismissed. */
  choose(dialog: ChoiceDialog): Promise<string | null>
  openSettings(): void
  exitToMenu(): void
}

export interface ChoiceDialog {
  title: string
  message?: string
  options: readonly { id: string; label: string; description?: string; primary?: boolean }[]
  /** Label of the dismiss button. Omit to force a choice. */
  cancelLabel?: string
}
