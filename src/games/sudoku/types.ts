export type Digit = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9
/** 0 is an empty cell. */
export type CellValue = 0 | Digit
/** Row-major index, 0..80. */
export type CellIndex = number

export const DIGITS: readonly Digit[] = [1, 2, 3, 4, 5, 6, 7, 8, 9]

export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert'

export const DIFFICULTIES: readonly { id: Difficulty; name: string; description: string }[] = [
  { id: 'easy', name: 'Easy', description: 'Many numbers given, single candidates only' },
  { id: 'medium', name: 'Medium', description: 'Fewer numbers, needs some searching' },
  { id: 'hard', name: 'Hard', description: 'Needs notes, pairs and pointing' },
  { id: 'expert', name: 'Expert', description: 'Needs advanced techniques' },
]

export interface Puzzle {
  difficulty: Difficulty
  givens: readonly CellValue[]
  solution: readonly Digit[]
}

/** Notes as a bitmask: bit `1 << digit` is set when the digit is noted. */
export type NoteMask = number

/** Everything a move changed in one cell; one move can touch several cells (automatic note removal). */
export interface CellChange {
  cell: CellIndex
  valueBefore: CellValue
  valueAfter: CellValue
  notesBefore: NoteMask
  notesAfter: NoteMask
}

export type Move = readonly CellChange[]

/** Plain JSON: this is exactly what is saved. Treat as immutable. */
export interface SudokuState {
  version: 1
  puzzle: Puzzle
  values: readonly CellValue[]
  notes: readonly NoteMask[]
  undo: readonly Move[]
  redo: readonly Move[]
  elapsedMs: number
  status: 'playing' | 'solved'
}

/**
 * Where each note sits in the 3x3 note grid of a cell (row-major slot 0..8):
 *   1 2 3
 *   8 9 4
 *   7 6 5
 */
export const NOTE_SLOTS: Readonly<Record<Digit, number>> = { 1: 0, 2: 1, 3: 2, 4: 5, 5: 8, 6: 7, 7: 6, 8: 3, 9: 4 }
