// Also loaded by the main menu: keep the generator out of these imports.
import type { KeyValueStore } from '../../../core/storage'
import { LEVELS } from '../types'
import type { Level, PipesState } from '../types'

const GAME_KEY = 'game'
const STATS_KEY = 'stats'

export interface LevelStats {
  started: number
  won: number
  bestMs: number | null
}

export type Statistics = Record<Level, LevelStats>

export function saveGame(store: KeyValueStore, state: PipesState): void {
  store.set(GAME_KEY, state)
}

/** The saved game, or null when there is none or it cannot be trusted. */
export function loadGame(store: KeyValueStore): PipesState | null {
  return store.get<PipesState>(GAME_KEY)
}

/** Always returns complete statistics. */
export function loadStats(store: KeyValueStore): Statistics {
  const saved = store.get<Partial<Statistics>>(STATS_KEY)
  const stats = {} as Statistics
  for (const { id } of LEVELS) stats[id] = saved?.[id] ?? { started: 0, won: 0, bestMs: null }
  return stats
}

/** Call once for every new puzzle. */
export function recordStarted(store: KeyValueStore, level: Level): void {
  const stats = loadStats(store)
  stats[level].started++
  store.set(STATS_KEY, stats)
}

/** Call once, when a game's status turns to 'won'. */
export function recordWon(store: KeyValueStore, state: PipesState): void {
  const stats = loadStats(store)
  const entry = stats[state.level]
  entry.won++
  entry.bestMs = entry.bestMs === null ? state.elapsedMs : Math.min(entry.bestMs, state.elapsedMs)
  store.set(STATS_KEY, stats)
}
