// Also loaded by the main menu: keep the generator out of these imports.
import type { KeyValueStore } from '../../../core/storage'
import { LEVELS } from '../types'
import type { CellIndex, Level, Move, PipesState } from '../types'
import { MAX_UNDO } from './game'
import { isSolved, SIDES, turned } from './grid'

const GAME_KEY = 'game'
const STATS_KEY = 'stats'
/** Far above what any screen fits. */
const MAX_SIDE = 100

/** Tiles are a hex digit per cell and each history is a flat list of cell and turn. */
interface SavedGame {
  version: 1
  level: Level
  cols: number
  rows: number
  tiles: string
  source: CellIndex
  destinations: readonly CellIndex[]
  undo: number[]
  redo: number[]
  elapsedMs: number
}

const packMoves = (moves: readonly Move[]): number[] => {
  const list: number[] = []
  for (const { cell, turn } of moves) list.push(cell, turn)
  return list
}

export function saveGame(store: KeyValueStore, state: PipesState): void {
  const saved: SavedGame = {
    version: 1,
    level: state.level,
    cols: state.cols,
    rows: state.rows,
    tiles: state.tiles.map((t) => t.toString(16)).join(''),
    source: state.source,
    destinations: state.destinations,
    undo: packMoves(state.undo),
    redo: packMoves(state.redo),
    elapsedMs: state.elapsedMs,
  }
  store.set(GAME_KEY, saved)
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null
const isInt = (x: unknown, min: number, max: number): x is number =>
  Number.isInteger(x) && (x as number) >= min && (x as number) <= max
const isDuration = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0
const isLevel = (x: unknown): x is Level => LEVELS.some((l) => l.id === x)

function parseMoves(data: unknown, tiles: readonly number[]): Move[] | null {
  if (!Array.isArray(data) || data.length % 2 !== 0 || data.length > MAX_UNDO * 2) return null
  const moves: Move[] = []
  for (let i = 0; i < data.length; i += 2) {
    const cell: unknown = data[i]
    const turn: unknown = data[i + 1]
    if (!isInt(cell, 0, tiles.length - 1) || (turn !== 1 && turn !== -1)) return null
    // Only a pipe can have been turned, and turning never makes or removes one.
    if (turned(tiles[cell], turn) === tiles[cell]) return null
    moves.push({ cell, turn })
  }
  return moves
}

function parseGame(data: unknown): PipesState | null {
  if (!isObject(data) || data.version !== 1 || !isLevel(data.level)) return null
  const { level, cols, rows, source, elapsedMs } = data
  if (!isInt(cols, 1, MAX_SIDE) || !isInt(rows, 1, MAX_SIDE) || !isDuration(elapsedMs)) return null
  const size = cols * rows
  // No f: a cross would not turn.
  if (typeof data.tiles !== 'string' || data.tiles.length !== size || !/^[0-9a-e]*$/.test(data.tiles)) return null
  const tiles = Array.from(data.tiles, (c) => parseInt(c, 16))
  if (!isInt(source, 0, size - 1)) return null

  const list: unknown = data.destinations
  if (!Array.isArray(list) || list.length === 0 || list.length >= size) return null
  const isDestination = (c: unknown): c is CellIndex => isInt(c, 0, size - 1) && c !== source && SIDES.includes(tiles[c])
  if (!list.every(isDestination) || new Set(list).size !== list.length) return null

  const undo = parseMoves(data.undo, tiles)
  const redo = parseMoves(data.redo, tiles)
  if (!undo || !redo) return null

  const puzzle = { cols, rows, tiles, source, destinations: list.slice() }
  const status = isSolved(puzzle) ? 'won' : 'playing'
  return { version: 1, level, ...puzzle, undo, redo, elapsedMs, status }
}

/** The saved game, or null when there is none or it cannot be trusted. */
export function loadGame(store: KeyValueStore): PipesState | null {
  try {
    return parseGame(store.get<unknown>(GAME_KEY))
  } catch {
    return null
  }
}

export interface LevelStats {
  started: number
  won: number
  bestMs: number | null
}

export type Statistics = Record<Level, LevelStats>

/** Always returns complete statistics; damaged fields start over. */
export function loadStats(store: KeyValueStore): Statistics {
  const data = store.get<unknown>(STATS_KEY)
  const count = (x: unknown) => (isInt(x, 0, Number.MAX_SAFE_INTEGER) ? x : 0)
  const stats = {} as Statistics
  for (const { id } of LEVELS) {
    const entry = isObject(data) && isObject(data[id]) ? (data[id] as Record<string, unknown>) : {}
    stats[id] = {
      started: count(entry.started),
      won: count(entry.won),
      bestMs: isDuration(entry.bestMs) ? entry.bestMs : null,
    }
  }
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
