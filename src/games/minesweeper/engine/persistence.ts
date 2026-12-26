import type { KeyValueStore } from '../../../core/storage'
import { LEVELS } from '../types'
import type { Level, MinesweeperState } from '../types'

const GAME_KEY = 'game'
const STATS_KEY = 'stats'

export function saveGame(store: KeyValueStore, state: MinesweeperState): void {
  store.set(GAME_KEY, state)
}

/** The saved game, or null when there is none or it cannot be trusted. */
export function loadGame(store: KeyValueStore): MinesweeperState | null {
  return store.get<MinesweeperState>(GAME_KEY)
}

export interface LevelStats {
  started: number
  won: number
  bestMs: number | null
}

export type Statistics = Record<Level, LevelStats>

/** Always returns complete statistics; damaged fields start over. */
export function loadStats(store: KeyValueStore): Statistics {
  const saved = store.get<Partial<Statistics>>(STATS_KEY)
  return Object.fromEntries(LEVELS.map(({ id }) => [id, saved?.[id] ?? { started: 0, won: 0, bestMs: null }])) as Statistics
}

/** Call once, when the first cell of a new board is opened. */
export function recordStarted(store: KeyValueStore, level: Level): void {
  const stats = loadStats(store)
  stats[level].started++
  store.set(STATS_KEY, stats)
}

/** Call once, when a game's status turns to 'won'. Assisted games are not counted. */
export function recordWon(store: KeyValueStore, state: MinesweeperState): void {
  if (state.assisted) return
  const stats = loadStats(store)
  const entry = stats[state.level]
  entry.won++
  entry.bestMs = entry.bestMs === null ? state.elapsedMs : Math.min(entry.bestMs, state.elapsedMs)
  store.set(STATS_KEY, stats)
}
