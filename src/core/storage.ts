/** Persistent key/value storage for JSON-serialisable values, scoped by a prefix. */
export interface KeyValueStore {
  get<T>(key: string): T | null
  set<T>(key: string, value: T): void
  remove(key: string): void
}

const ROOT = 'pwagames'
const memory = new Map<string, string>()

/**
 * Creates a store whose keys live under `pwagames:<scope>:`. Falls back to memory when
 * localStorage is unavailable or full, so games never crash on a failed save.
 */
export function createStore(scope: string): KeyValueStore {
  const full = (key: string) => `${ROOT}:${scope}:${key}`
  return {
    get<T>(key: string): T | null {
      let raw: string | null | undefined = memory.get(full(key))
      if (raw === undefined) {
        try {
          raw = localStorage.getItem(full(key))
        } catch {
          raw = null
        }
      }
      if (raw == null) return null
      try {
        return JSON.parse(raw) as T
      } catch {
        return null
      }
    },
    set<T>(key: string, value: T): void {
      const raw = JSON.stringify(value)
      try {
        localStorage.setItem(full(key), raw)
        memory.delete(full(key))
      } catch {
        memory.set(full(key), raw)
      }
    },
    remove(key: string): void {
      memory.delete(full(key))
      try {
        localStorage.removeItem(full(key))
      } catch {
        // Nothing persisted, nothing to remove.
      }
    },
  }
}
