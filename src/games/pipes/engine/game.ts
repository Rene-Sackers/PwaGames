import type { CellIndex, Level, Move, PipesState, Puzzle, Turn } from '../types'
import { flow, isSolved, turned } from './grid'

export const MAX_UNDO = 1000

export const newGame = (level: Level, { cols, rows, tiles, source, destinations }: Puzzle): PipesState => ({
  version: 1,
  level,
  cols,
  rows,
  tiles,
  source,
  destinations,
  undo: [],
  redo: [],
  elapsedMs: 0,
  status: 'playing',
})

function withTurn(state: PipesState, { cell, turn }: Move): PipesState {
  const tiles = state.tiles.slice()
  tiles[cell] = turned(tiles[cell], turn)
  const next = { ...state, tiles }
  return { ...next, status: isSolved(next) ? 'won' : 'playing' }
}

/** Turns a block. Cells without a pipe stay as they are, and so does a solved board. */
export function turnBlock(state: PipesState, cell: CellIndex, turn: Turn): PipesState {
  if (state.status !== 'playing' || turned(state.tiles[cell], turn) === state.tiles[cell]) return state
  const move = { cell, turn }
  return { ...withTurn(state, move), undo: [...state.undo, move].slice(-MAX_UNDO), redo: [] }
}

export const canUndo = (state: PipesState): boolean => state.status === 'playing' && state.undo.length > 0
export const canRedo = (state: PipesState): boolean => state.status === 'playing' && state.redo.length > 0

export function undo(state: PipesState): PipesState {
  if (!canUndo(state)) return state
  const move = state.undo[state.undo.length - 1]
  const back: Move = { cell: move.cell, turn: move.turn === 1 ? -1 : 1 }
  return { ...withTurn(state, back), undo: state.undo.slice(0, -1), redo: [...state.redo, move] }
}

export function redo(state: PipesState): PipesState {
  if (!canRedo(state)) return state
  const move = state.redo[state.redo.length - 1]
  return { ...withTurn(state, move), undo: [...state.undo, move], redo: state.redo.slice(0, -1) }
}

export const addElapsed = (state: PipesState, ms: number): PipesState =>
  state.status === 'playing' && ms > 0 ? { ...state, elapsedMs: state.elapsedMs + ms } : state

/** The number of destinations with water. */
export function reached(state: PipesState): number {
  const wet = flow(state)
  return state.destinations.filter((cell) => wet.has(cell)).length
}
