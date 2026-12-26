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
  /** Mines per cell. */
  density: number
  /** Boards need only the numbers, no trying out layouts or counting the mines left. */
  simple: boolean
}

export const LEVELS: readonly LevelInfo[] = [
  { id: 'easy', name: 'Easy', description: 'Small board, few mines', short: 9, long: 13, density: 0.123, simple: true },
  { id: 'medium', name: 'Medium', description: 'Larger board, more mines', short: 13, long: 18, density: 0.156, simple: true },
  { id: 'hard', name: 'Hard', description: 'Many mines, needs careful counting', short: 16, long: 22, density: 0.18, simple: false },
  { id: 'expert', name: 'Expert', description: 'The largest and densest board', short: 16, long: 30, density: 0.206, simple: false },
]

export interface Grid {
  cols: number
  rows: number
}

export const CLOSED = 0
export const OPEN = 1
export const FLAG = 2
export type CellState = typeof CLOSED | typeof OPEN | typeof FLAG

export interface CellChange {
  cell: CellIndex
  before: CellState
  after: CellState
}

export type Move = readonly CellChange[]

/** Plain JSON. Treat as immutable. */
export interface MinesweeperState extends Grid {
  version: 1
  level: Level
  /** Sorted; empty until the first cell is opened, because the mines are laid around that cell. */
  mines: readonly CellIndex[]
  /** The number of mines on the board, also before they are laid. */
  mineCount: number
  /** The first opened cell. */
  start: CellIndex | null
  cells: readonly CellState[]
  /** Mines that were opened; they end the game until that is undone. */
  exploded: readonly CellIndex[]
  undo: readonly Move[]
  redo: readonly Move[]
  elapsedMs: number
  /** Continued after a mine or retried: does not count for best times. */
  assisted: boolean
  status: 'ready' | 'playing' | 'won' | 'lost'
}
