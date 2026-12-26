import { CELLS, PEERS, UNITS } from './grid'
import { DIGITS } from '../types'
import type { CellChange, CellIndex, CellValue, Digit, Move, NoteMask, Puzzle, SudokuState } from '../types'

export const MAX_UNDO = 500

export interface SetValueOptions {
  /** Remove the placed digit from the notes of every peer. */
  autoRemoveNotes: boolean
}

export function newGame(puzzle: Puzzle): SudokuState {
  return {
    version: 1,
    puzzle,
    values: puzzle.givens.slice(),
    notes: new Array<NoteMask>(81).fill(0),
    undo: [],
    redo: [],
    elapsedMs: 0,
    status: 'playing',
  }
}

export const isGiven = (state: SudokuState, cell: CellIndex): boolean => state.puzzle.givens[cell] !== 0

export const isSolution = (puzzle: Puzzle, values: readonly CellValue[]): boolean =>
  puzzle.solution.every((digit, cell) => values[cell] === digit)

const editable = (state: SudokuState, cell: CellIndex): boolean =>
  state.status === 'playing' && !isGiven(state, cell)

function change(state: SudokuState, cell: CellIndex, value: CellValue, notes: NoteMask): CellChange {
  return {
    cell,
    valueBefore: state.values[cell],
    valueAfter: value,
    notesBefore: state.notes[cell],
    notesAfter: notes,
  }
}

function apply(state: SudokuState, move: Move, direction: 'forward' | 'back'): SudokuState {
  const values = state.values.slice()
  const notes = state.notes.slice()
  for (const c of move) {
    values[c.cell] = direction === 'forward' ? c.valueAfter : c.valueBefore
    notes[c.cell] = direction === 'forward' ? c.notesAfter : c.notesBefore
  }
  return { ...state, values, notes, status: isSolution(state.puzzle, values) ? 'solved' : 'playing' }
}

function commit(state: SudokuState, move: Move): SudokuState {
  return { ...apply(state, move, 'forward'), undo: [...state.undo, move].slice(-MAX_UNDO), redo: [] }
}

/** Enters a digit without ever toggling it off (used by handwriting). */
export function placeValue(
  state: SudokuState,
  cell: CellIndex,
  digit: Digit,
  options: SetValueOptions,
): SudokuState {
  if (!editable(state, cell) || state.values[cell] === digit) return state
  const move: CellChange[] = [change(state, cell, digit, 0)]
  if (options.autoRemoveNotes) {
    for (const peer of PEERS[cell]) {
      const notes = state.notes[peer]
      if (notes & (1 << digit)) move.push(change(state, peer, state.values[peer], notes & ~(1 << digit)))
    }
  }
  return commit(state, move)
}

/** Like `placeValue`, but entering the digit a cell already holds clears it. */
export function setValue(
  state: SudokuState,
  cell: CellIndex,
  digit: Digit,
  options: SetValueOptions,
): SudokuState {
  return state.values[cell] === digit ? clearCell(state, cell) : placeValue(state, cell, digit, options)
}

export function toggleNote(state: SudokuState, cell: CellIndex, digit: Digit): SudokuState {
  if (!editable(state, cell) || state.values[cell] !== 0) return state
  return commit(state, [change(state, cell, 0, state.notes[cell] ^ (1 << digit))])
}

export function clearCell(state: SudokuState, cell: CellIndex): SudokuState {
  if (!editable(state, cell) || (state.values[cell] === 0 && state.notes[cell] === 0)) return state
  return commit(state, [change(state, cell, 0, 0)])
}

/** A solved game is final, so neither undo nor redo applies to it. */
export const canUndo = (state: SudokuState): boolean => state.status === 'playing' && state.undo.length > 0
export const canRedo = (state: SudokuState): boolean => state.status === 'playing' && state.redo.length > 0

export function undo(state: SudokuState): SudokuState {
  if (!canUndo(state)) return state
  const move = state.undo[state.undo.length - 1]
  return { ...apply(state, move, 'back'), undo: state.undo.slice(0, -1), redo: [...state.redo, move] }
}

export function redo(state: SudokuState): SudokuState {
  if (!canRedo(state)) return state
  const move = state.redo[state.redo.length - 1]
  return { ...apply(state, move, 'forward'), undo: [...state.undo, move], redo: state.redo.slice(0, -1) }
}

/** Back to the givens with an empty history. The clock keeps running, so best times stay honest. */
export function resetPuzzle(state: SudokuState): SudokuState {
  return { ...newGame(state.puzzle), elapsedMs: state.elapsedMs }
}

export function addElapsed(state: SudokuState, ms: number): SudokuState {
  if (state.status !== 'playing' || !(ms > 0)) return state
  return { ...state, elapsedMs: state.elapsedMs + ms }
}

export function remainingCounts(state: SudokuState): Record<Digit, number> {
  const counts = {} as Record<Digit, number>
  for (const digit of DIGITS) counts[digit] = Math.max(0, 9 - state.values.filter((v) => v === digit).length)
  return counts
}

/** Fraction (0..1) of the non-given cells that hold a value. */
export function progress(state: SudokuState): number {
  const open = CELLS.filter((cell) => !isGiven(state, cell))
  return open.length === 0 ? 1 : open.filter((cell) => state.values[cell] !== 0).length / open.length
}

/** Every cell whose value occurs again in its row, column or box. */
export function findConflicts(state: SudokuState): Set<CellIndex> {
  const conflicts = new Set<CellIndex>()
  for (const unit of UNITS) {
    for (const cell of unit) {
      const value = state.values[cell]
      if (value && unit.some((other) => other !== cell && state.values[other] === value)) conflicts.add(cell)
    }
  }
  return conflicts
}

/** Entered cells that differ from the solution. */
export function findMistakes(state: SudokuState): Set<CellIndex> {
  return new Set(
    CELLS.filter(
      (cell) => !isGiven(state, cell) && state.values[cell] !== 0 && state.values[cell] !== state.puzzle.solution[cell],
    ),
  )
}

/** Cells that look different between two states. */
export function changedCells(before: SudokuState, after: SudokuState): CellIndex[] {
  return CELLS.filter(
    (cell) =>
      before.values[cell] !== after.values[cell] ||
      before.notes[cell] !== after.notes[cell] ||
      isGiven(before, cell) !== isGiven(after, cell),
  )
}
