/** Row-major index, 0..cols * rows - 1. */
export type CellIndex = number

export type Level = 'easy' | 'medium' | 'hard' | 'expert'

export interface LevelInfo {
  id: Level
  name: string
  description: string
  /** Largest board: cells along the short and the long side. Smaller screens get fewer cells. */
  short: number
  long: number
  /** Destinations per cell. */
  destinations: number
  /** Part of the cells without a pipe. */
  gaps: number
}

export const LEVELS: readonly LevelInfo[] = [
  { id: 'easy', name: 'Easy', description: 'Small board, few destinations', short: 7, long: 9, destinations: 0.05, gaps: 0.2 },
  { id: 'medium', name: 'Medium', description: 'Larger board, more destinations', short: 9, long: 12, destinations: 0.055, gaps: 0.15 },
  { id: 'hard', name: 'Hard', description: 'Many destinations and decoys', short: 11, long: 15, destinations: 0.065, gaps: 0.1 },
  { id: 'expert', name: 'Expert', description: 'The largest board, full of decoys', short: 14, long: 20, destinations: 0.075, gaps: 0.05 },
]

export interface Grid {
  cols: number
  rows: number
}

export const NORTH = 1
export const EAST = 2
export const SOUTH = 4
export const WEST = 8
/** The sides a block's pipe opens to: a sum of the four above, 0 for a cell without a pipe. */
export type Openings = number

/** A quarter turn: 1 is clockwise, -1 counter-clockwise. */
export type Turn = 1 | -1

export interface Move {
  cell: CellIndex
  turn: Turn
}

export interface Puzzle extends Grid {
  /** Openings per cell, as they lie before the first turn. Never a cross: it would not turn. */
  tiles: readonly Openings[]
  source: CellIndex
  /** Each has exactly one opening. */
  destinations: readonly CellIndex[]
}

/** Plain JSON. Treat as immutable. */
export interface PipesState extends Puzzle {
  version: 1
  level: Level
  /** As they lie now. */
  tiles: readonly Openings[]
  undo: readonly Move[]
  redo: readonly Move[]
  elapsedMs: number
  status: 'playing' | 'won'
}
