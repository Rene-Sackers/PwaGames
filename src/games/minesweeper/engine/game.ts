import { CLOSED, FLAG, LEVELS, OPEN } from '../types'
import type { CellIndex, CellState, Grid, Level, MinesweeperState, Move } from '../types'
import { countMines, neighbours } from './grid'

export const MAX_UNDO = 500

export function newGame(level: Level, { cols, rows }: Grid): MinesweeperState {
  const { density } = LEVELS.find((l) => l.id === level)!
  return {
    version: 1,
    level,
    cols,
    rows,
    mines: [],
    mineCount: Math.max(1, Math.round(cols * rows * density)),
    start: null,
    cells: new Array<CellState>(cols * rows).fill(CLOSED),
    exploded: [],
    undo: [],
    redo: [],
    elapsedMs: 0,
    assisted: false,
    status: 'ready',
  }
}

/** Closed cells that opening `targets` opens: empty areas open up to and including their numbers. */
function reach(state: MinesweeperState, targets: readonly CellIndex[]): CellIndex[] {
  const counts = countMines(state, state.mines)
  const seen = new Set(targets.filter((cell) => state.cells[cell] === CLOSED))
  // A Set also visits what is added while iterating.
  for (const cell of seen) {
    if (counts[cell] === 0) for (const next of neighbours(cell, state)) if (state.cells[next] === CLOSED) seen.add(next)
  }
  return [...seen]
}

function withCells(state: MinesweeperState, move: Move, side: 'before' | 'after'): MinesweeperState {
  const cells = state.cells.slice()
  for (const change of move) cells[change.cell] = change[side]
  return { ...state, cells }
}

function commit(state: MinesweeperState, move: Move): MinesweeperState {
  if (!move.length) return state
  const next = withCells(state, move, 'after')
  const opened = next.cells.filter((c) => c === OPEN).length
  const won = opened === next.cells.length - next.mines.length
  return { ...next, undo: [...state.undo, move].slice(-MAX_UNDO), redo: [], status: won ? 'won' : 'playing' }
}

function openAll(state: MinesweeperState, targets: readonly CellIndex[]): MinesweeperState {
  const hit = targets.filter((cell) => state.cells[cell] === CLOSED && state.mines.includes(cell))
  // Nothing opens along with a mine, so undoing it is just forgetting it.
  if (hit.length) return { ...state, exploded: hit, status: 'lost' }
  return commit(state, reach(state, targets).map((cell) => ({ cell, before: CLOSED, after: OPEN })))
}

/** First opening: lays the mines. It cannot be undone. `mines` must keep `start` and its neighbours free. */
export function startGame(state: MinesweeperState, start: CellIndex, mines: readonly CellIndex[]): MinesweeperState {
  if (state.status !== 'ready') return state
  const laid: MinesweeperState = { ...state, mines, mineCount: mines.length, start, status: 'playing' }
  return { ...openAll(laid, [start]), undo: [] }
}

/** Opens a closed cell. Flagged cells are protected. */
export const openCell = (state: MinesweeperState, cell: CellIndex): MinesweeperState =>
  state.status === 'playing' && state.cells[cell] === CLOSED ? openAll(state, [cell]) : state

/** Opens the rest around an open number once it has as many flags as mines. A wrong flag can hit a mine. */
export function openAround(state: MinesweeperState, cell: CellIndex): MinesweeperState {
  if (state.status !== 'playing' || state.cells[cell] !== OPEN) return state
  const around = neighbours(cell, state)
  const flags = around.filter((c) => state.cells[c] === FLAG).length
  const mines = around.filter((c) => state.mines.includes(c)).length
  return flags === mines ? openAll(state, around) : state
}

export function toggleFlag(state: MinesweeperState, cell: CellIndex): MinesweeperState {
  const before = state.cells[cell]
  if (state.status !== 'playing' || before === OPEN) return state
  return commit(state, [{ cell, before, after: before === FLAG ? CLOSED : FLAG }])
}

export const canUndo = (state: MinesweeperState): boolean =>
  state.status === 'lost' || (state.status === 'playing' && state.undo.length > 0)
export const canRedo = (state: MinesweeperState): boolean => state.status === 'playing' && state.redo.length > 0

/** After a mine it takes back only that; the game then no longer counts. */
export function undo(state: MinesweeperState): MinesweeperState {
  if (!canUndo(state)) return state
  if (state.status === 'lost') return { ...state, exploded: [], assisted: true, status: 'playing' }
  const move = state.undo[state.undo.length - 1]
  return { ...withCells(state, move, 'before'), undo: state.undo.slice(0, -1), redo: [...state.redo, move] }
}

export function redo(state: MinesweeperState): MinesweeperState {
  if (!canRedo(state)) return state
  const move = state.redo[state.redo.length - 1]
  return { ...withCells(state, move, 'after'), undo: [...state.undo, move], redo: state.redo.slice(0, -1) }
}

/** The same board from the start, with the first cell already opened. */
export function retry(state: MinesweeperState): MinesweeperState {
  if (state.start === null) return state
  return { ...startGame(newGame(state.level, state), state.start, state.mines), assisted: true }
}

export const addElapsed = (state: MinesweeperState, ms: number): MinesweeperState =>
  state.status === 'playing' && ms > 0 ? { ...state, elapsedMs: state.elapsedMs + ms } : state

/** Mines not flagged yet; negative with too many flags. */
export const minesLeft = (state: MinesweeperState): number =>
  state.mineCount - state.cells.filter((c) => c === FLAG).length

/** Opened part of the safe cells, 0..1. */
export const progress = (state: MinesweeperState): number =>
  state.cells.filter((c) => c === OPEN).length / (state.cells.length - state.mineCount)
