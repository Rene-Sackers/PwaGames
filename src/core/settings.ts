import type { KeyValueStore } from './storage'

/** Declarative settings: the shared settings page renders these, games only describe them. */
export interface ToggleSetting {
  type: 'toggle'
  key: string
  label: string
  description?: string
  default: boolean
}

export interface ChoiceSetting {
  type: 'choice'
  key: string
  label: string
  description?: string
  options: readonly { value: string; label: string; description?: string }[]
  default: string
}

export type SettingDefinition = ToggleSetting | ChoiceSetting

export interface SettingGroup {
  title: string
  settings: readonly SettingDefinition[]
}

export type SettingValue = boolean | string

export interface SettingsStore {
  readonly groups: readonly SettingGroup[]
  /** Current value of a toggle setting, or its default. Throws for unknown keys. */
  toggle(key: string): boolean
  /** Current value of a choice setting, or its default. Throws for unknown keys. */
  choice(key: string): string
  set(key: string, value: SettingValue): void
  reset(): void
  /** Called after every change. Returns an unsubscribe function. */
  subscribe(listener: (key: string) => void): () => void
}

const STORAGE_KEY = 'settings'

export function createSettings(store: KeyValueStore, groups: readonly SettingGroup[]): SettingsStore {
  const definitions = new Map(groups.flatMap((g) => g.settings).map((s) => [s.key, s]))
  const listeners = new Set<(key: string) => void>()
  let values = store.get<Record<string, SettingValue>>(STORAGE_KEY) ?? {}

  const definition = (key: string): SettingDefinition => {
    const found = definitions.get(key)
    if (!found) throw new Error(`Unknown setting: ${key}`)
    return found
  }
  const isValid = (def: SettingDefinition, value: unknown): boolean =>
    def.type === 'toggle' ? typeof value === 'boolean' : def.options.some((o) => o.value === value)
  const read = (key: string): SettingValue => {
    const def = definition(key)
    return isValid(def, values[key]) ? values[key]! : def.default
  }
  const notify = (key: string) => listeners.forEach((listener) => listener(key))

  return {
    groups,
    toggle: (key) => read(key) as boolean,
    choice: (key) => read(key) as string,
    set(key, value) {
      if (!isValid(definition(key), value)) throw new Error(`Invalid value for setting ${key}`)
      values = { ...values, [key]: value }
      store.set(STORAGE_KEY, values)
      notify(key)
    },
    reset() {
      values = {}
      store.remove(STORAGE_KEY)
      definitions.forEach((_, key) => notify(key))
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}
