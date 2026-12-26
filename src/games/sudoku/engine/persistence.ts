import type { KeyValueStore } from '../../../core/storage'
import { MAX_UNDO, isSolution } from './game'
import { UNITS, formatGrid, parseGrid } from './grid'
import { ALL_CANDIDATES } from './solver'
import { DIFFICULTIES } from '../types'
import type { CellChange, CellValue, Difficulty, Digit, Move, NoteMask, SudokuState } from '../types'

const GAME_KEY = 'game'
const STATS_KEY = 'stats'
export const MAX_RECENT_SEEDS = 30

/** Grids are strings and each move is a flat list of 5 numbers per changed cell. */
interface SavedGame {
  version: 1
  difficulty: Difficulty
  givens: string
  solution: string
  values: string
  notes: NoteMask[]
  undo: number[][]
  redo: number[][]
  elapsedMs: number
}

const packMove = (move: Move): number[] =>
  move.flatMap((c) => [c.cell, c.valueBefore, c.valueAfter, c.notesBefore, c.notesAfter])

export function saveGame(store: KeyValueStore, state: SudokuState): void {
  const saved: SavedGame = {
    version: 1,
    difficulty: state.puzzle.difficulty,
    givens: formatGrid(state.puzzle.givens),
    solution: formatGrid(state.puzzle.solution),
    values: formatGrid(state.values),
    notes: state.notes.slice(),
    undo: state.undo.map(packMove),
    redo: state.redo.map(packMove),
    elapsedMs: state.elapsedMs,
  }
  store.set(GAME_KEY, saved)
}

export function clearGame(store: KeyValueStore): void {
  store.remove(GAME_KEY)
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null
const isInt = (x: unknown, min: number, max: number): x is number =>
  Number.isInteger(x) && (x as number) >= min && (x as number) <= max
const isDuration = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0
const isNotes = (x: unknown): x is NoteMask => isInt(x, 0, ALL_CANDIDATES) && (x & 1) === 0
const isGridText = (x: unknown): x is string => typeof x === 'string' && /^[0-9]{81}$/.test(x)
const isDifficulty = (x: unknown): x is Difficulty => DIFFICULTIES.some((d) => d.id === x)

function unpackMove(data: unknown, givens: readonly number[]): Move | null {
  if (!Array.isArray(data) || data.length === 0 || data.length % 5 !== 0) return null
  const move: CellChange[] = []
  for (let i = 0; i < data.length; i += 5) {
    const [cell, valueBefore, valueAfter, notesBefore, notesAfter] = data.slice(i, i + 5) as unknown[]
    if (!isInt(cell, 0, 80) || givens[cell] !== 0) return null
    if (!isInt(valueBefore, 0, 9) || !isInt(valueAfter, 0, 9)) return null
    if (!isNotes(notesBefore) || !isNotes(notesAfter)) return null
    move.push({
      cell,
      valueBefore: valueBefore as CellValue,
      valueAfter: valueAfter as CellValue,
      notesBefore,
      notesAfter,
    })
  }
  return move
}

/** Checks that walking the history from the current board never contradicts it. */
function historyFits(
  moves: readonly Move[],
  values: readonly number[],
  notes: readonly number[],
  direction: 'undo' | 'redo',
): boolean {
  const v = values.slice()
  const n = notes.slice()
  // Both stacks keep the next move to apply at the end.
  for (let i = moves.length - 1; i >= 0; i--) {
    for (const c of moves[i]) {
      const back = direction === 'undo'
      if (v[c.cell] !== (back ? c.valueAfter : c.valueBefore)) return false
      if (n[c.cell] !== (back ? c.notesAfter : c.notesBefore)) return false
      v[c.cell] = back ? c.valueBefore : c.valueAfter
      n[c.cell] = back ? c.notesBefore : c.notesAfter
    }
  }
  return true
}

function parseGame(data: unknown): SudokuState | null {
  if (!isObject(data) || data.version !== 1 || !isDifficulty(data.difficulty)) return null
  if (!isGridText(data.givens) || !isGridText(data.solution) || !isGridText(data.values)) return null
  const givens = parseGrid(data.givens) as CellValue[]
  const solution = parseGrid(data.solution) as Digit[]
  const values = parseGrid(data.values) as CellValue[]
  const { notes, elapsedMs } = data
  if (!UNITS.every((unit) => new Set(unit.map((c) => solution[c]).filter(Boolean)).size === 9)) return null
  if (givens.some((g, i) => g !== 0 && (g !== solution[i] || values[i] !== g))) return null
  if (!Array.isArray(notes) || notes.length !== 81 || !notes.every(isNotes)) return null
  if (notes.some((mask, i) => mask !== 0 && values[i] !== 0)) return null
  if (!isDuration(elapsedMs)) return null

  const history = (list: unknown): Move[] | null => {
    if (!Array.isArray(list) || list.length > MAX_UNDO) return null
    const moves = list.map((m) => unpackMove(m, givens))
    return moves.every((m): m is Move => m !== null) ? moves : null
  }
  const undo = history(data.undo)
  const redo = history(data.redo)
  if (!undo || !redo) return null
  if (!historyFits(undo, values, notes, 'undo') || !historyFits(redo, values, notes, 'redo')) return null

  const puzzle = { difficulty: data.difficulty, givens, solution }
  const status = isSolution(puzzle, values) ? 'solved' : 'playing'
  return { version: 1, puzzle, values, notes: notes.slice(), undo, redo, elapsedMs, status }
}

/** The saved game, or null when there is none or it cannot be trusted. */
export function loadGame(store: KeyValueStore): SudokuState | null {
  try {
    return parseGame(store.get<unknown>(GAME_KEY))
  } catch {
    return null
  }
}

export interface DifficultyStats {
  started: number
  solved: number
  bestMs: number | null
  /** Seed indices of recent games, newest last: pass to `createPuzzle` as `avoid`. */
  recentSeeds: number[]
}

export type Statistics = Record<Difficulty, DifficultyStats>

/** Always returns complete statistics; damaged fields start over. */
export function loadStats(store: KeyValueStore): Statistics {
  const data = store.get<unknown>(STATS_KEY)
  const stats = {} as Statistics
  for (const { id } of DIFFICULTIES) {
    const entry = isObject(data) && isObject(data[id]) ? (data[id] as Record<string, unknown>) : {}
    const count = (x: unknown) => (isInt(x, 0, Number.MAX_SAFE_INTEGER) ? x : 0)
    stats[id] = {
      started: count(entry.started),
      solved: count(entry.solved),
      bestMs: isDuration(entry.bestMs) ? entry.bestMs : null,
      recentSeeds: Array.isArray(entry.recentSeeds)
        ? entry.recentSeeds.filter((x): x is number => isInt(x, 0, 100000)).slice(-MAX_RECENT_SEEDS)
        : [],
    }
  }
  return stats
}

export function recordStarted(store: KeyValueStore, difficulty: Difficulty, seedIndex: number): void {
  const stats = loadStats(store)
  const entry = stats[difficulty]
  entry.started++
  entry.recentSeeds = [...entry.recentSeeds.filter((i) => i !== seedIndex), seedIndex].slice(-MAX_RECENT_SEEDS)
  store.set(STATS_KEY, stats)
}

/** Call once, when a game's status turns to 'solved'. */
export function recordSolved(store: KeyValueStore, difficulty: Difficulty, elapsedMs: number): void {
  const stats = loadStats(store)
  const entry = stats[difficulty]
  entry.solved++
  entry.bestMs = entry.bestMs === null ? elapsedMs : Math.min(entry.bestMs, elapsedMs)
  store.set(STATS_KEY, stats)
}
