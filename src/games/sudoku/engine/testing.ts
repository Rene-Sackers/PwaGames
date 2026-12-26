import type { KeyValueStore } from '../../../core/storage'

/** A seeded generator so tests are repeatable. */
export function testRng(seed = 1): () => number {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647
}

/** Round-trips through JSON like the real store. */
export function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    get: <T>(key: string) => (data.has(key) ? (JSON.parse(data.get(key)!) as T) : null),
    set: (key, value) => void data.set(key, JSON.stringify(value)),
    remove: (key) => void data.delete(key),
  }
}
