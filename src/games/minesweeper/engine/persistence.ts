// Also loaded by the main menu: keep the generator and the solver out of these imports.
import type { KeyValueStore } from '../../../core/storage'
import { CLOSED, FLAG, LEVELS, OPEN } from '../types'
import type { CellChange, CellIndex, CellState, Level, MinesweeperState, Move } from '../types'
import { MAX_UNDO } from './game'

const GAME_KEY = 'game'
const STATS_KEY = 'stats'
/** Far above what any screen fits. */
const MAX_SIDE = 100

/** Cells are a string and each move is a flat list of 3 numbers per changed cell. */
interface SavedGame {
  version: 1
  level: Level
  cols: number
  rows: number
  mines: readonly CellIndex[]
  mineCount: number
  start: CellIndex | null
  cells: string
  exploded: readonly CellIndex[]
  undo: number[][]
  redo: number[][]
  elapsedMs: number
  assisted: boolean
}

const packMove = (move: Move): number[] => move.flatMap((c) => [c.cell, c.before, c.after])

export function saveGame(store: KeyValueStore, state: MinesweeperState): void {
  const saved: SavedGame = {
    version: 1,
    level: state.level,
    cols: state.cols,
    rows: state.rows,
    mines: state.mines,
    mineCount: state.mineCount,
    start: state.start,
    cells: state.cells.join(''),
    exploded: state.exploded,
    undo: state.undo.map(packMove),
    redo: state.redo.map(packMove),
    elapsedMs: state.elapsedMs,
    assisted: state.assisted,
  }
  store.set(GAME_KEY, saved)
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null
const isInt = (x: unknown, min: number, max: number): x is number =>
  Number.isInteger(x) && (x as number) >= min && (x as number) <= max
const isDuration = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0
const isLevel = (x: unknown): x is Level => LEVELS.some((l) => l.id === x)

/** A list of distinct cell numbers, or null. */
function parseCells(data: unknown, size: number): CellIndex[] | null {
  if (!Array.isArray(data) || data.length > size) return null
  if (!data.every((c): c is number => isInt(c, 0, size - 1)) || new Set(data).size !== data.length) return null
  return data.slice()
}

/** The only changes a player can make: open or flag a closed cell, or remove a flag. */
const isChange = (before: unknown, after: unknown): boolean =>
  (before === CLOSED && (after === OPEN || after === FLAG)) || (before === FLAG && after === CLOSED)

function parseMove(data: unknown, size: number): Move | null {
  if (!Array.isArray(data) || data.length === 0 || data.length % 3 !== 0 || data.length > size * 3) return null
  const move: CellChange[] = []
  const seen = new Set<number>()
  for (let i = 0; i < data.length; i += 3) {
    const [cell, before, after] = data.slice(i, i + 3) as unknown[]
    if (!isInt(cell, 0, size - 1) || seen.has(cell) || !isChange(before, after)) return null
    seen.add(cell)
    move.push({ cell, before: before as CellState, after: after as CellState })
  }
  return move
}

/** Checks that walking the history from the current board never contradicts it. */
function historyFits(moves: readonly Move[], cells: readonly CellState[], direction: 'undo' | 'redo'): boolean {
  const board = cells.slice()
  const back = direction === 'undo'
  // Both stacks keep the next move to apply at the end.
  for (let i = moves.length - 1; i >= 0; i--) {
    for (const c of moves[i]) {
      if (board[c.cell] !== (back ? c.after : c.before)) return false
      board[c.cell] = back ? c.before : c.after
    }
  }
  return true
}

function parseGame(data: unknown): MinesweeperState | null {
  if (!isObject(data) || data.version !== 1 || !isLevel(data.level)) return null
  const { level, cols, rows, mineCount, start, elapsedMs, assisted } = data
  if (!isInt(cols, 1, MAX_SIDE) || !isInt(rows, 1, MAX_SIDE)) return null
  const size = cols * rows
  if (!isInt(mineCount, 0, size) || !isDuration(elapsedMs) || typeof assisted !== 'boolean') return null
  if (typeof data.cells !== 'string' || data.cells.length !== size || !/^[012]*$/.test(data.cells)) return null
  const cells = Array.from(data.cells, Number) as CellState[]

  const mines = parseCells(data.mines, size)
  const exploded = parseCells(data.exploded, size)
  if (!mines || !exploded || mines.some((m, i) => i > 0 && m < mines[i - 1])) return null
  const isMine = new Set(mines)
  if (mines.some((m) => cells[m] === OPEN) || exploded.some((c) => !isMine.has(c) || cells[c] !== CLOSED)) return null

  const history = (list: unknown): Move[] | null => {
    if (!Array.isArray(list) || list.length > MAX_UNDO) return null
    const moves = list.map((m) => parseMove(m, size))
    // The first opening cannot be undone, and no move ever opens a mine.
    const possible = (m: Move | null): m is Move =>
      m !== null && m.every((c) => c.cell !== start && !(c.after === OPEN && isMine.has(c.cell)))
    return moves.every(possible) ? moves : null
  }
  const undo = history(data.undo)
  const redo = history(data.redo)
  if (!undo || !redo || !historyFits(undo, cells, 'undo') || !historyFits(redo, cells, 'redo')) return null

  let status: MinesweeperState['status']
  if (start === null) {
    // Nothing can happen to a board before its mines are laid.
    if (mines.length || undo.length || redo.length || cells.some((c) => c !== CLOSED)) return null
    status = 'ready'
  } else {
    if (!isInt(start, 0, size - 1) || cells[start] !== OPEN || mines.length !== mineCount) return null
    const won = cells.filter((c) => c === OPEN).length === size - mines.length
    // Only a tiny board has no mines, and its first opening already wins.
    if (won ? exploded.length : !mines.length) return null
    status = exploded.length ? 'lost' : won ? 'won' : 'playing'
  }

  return {
    version: 1,
    level,
    cols,
    rows,
    mines,
    mineCount,
    start,
    cells,
    exploded,
    undo,
    redo,
    elapsedMs,
    assisted,
    status,
  }
}

/** The saved game, or null when there is none or it cannot be trusted. */
export function loadGame(store: KeyValueStore): MinesweeperState | null {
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
