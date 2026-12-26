import { findConflicts, findMistakes, isGiven } from '../engine/game'
import { CELLS, colOf, rowOf, sameBox, sameLine } from '../engine/grid'
import { DIGITS } from '../types'
import type { CellIndex, CellValue, Digit, NoteMask, SudokuState } from '../types'

export type MistakeMode = 'off' | 'conflicts' | 'solution'

export interface ViewOptions {
  highlightLines: boolean
  highlightBox: boolean
  highlightSame: boolean
  mistakes: MistakeMode
}

export interface Selection {
  cell: CellIndex | null
  /** Digit highlighted while no cell is selected. */
  digit: Digit | null
}

export type Highlight = '' | 'selected' | 'error' | 'same' | 'peer'

export interface CellView {
  value: CellValue
  given: boolean
  notes: NoteMask
  /** The notes that match the highlighted digit. */
  sameNotes: NoteMask
  highlight: Highlight
  /** Stays set on the selected cell, whose highlight is 'selected'. */
  error: boolean
}

export function computeView(state: SudokuState, selection: Selection, options: ViewOptions): CellView[] {
  const errors =
    options.mistakes === 'conflicts'
      ? findConflicts(state)
      : options.mistakes === 'solution'
        ? findMistakes(state)
        : new Set<CellIndex>()
  const selected = selection.cell
  const same = selected === null ? (selection.digit ?? 0) : options.highlightSame ? state.values[selected] : 0

  return CELLS.map((cell) => {
    const value = state.values[cell]
    const notes = state.notes[cell]
    const error = errors.has(cell)
    const peer =
      selected !== null &&
      ((options.highlightLines && sameLine(cell, selected)) || (options.highlightBox && sameBox(cell, selected)))
    const highlight: Highlight =
      cell === selected ? 'selected' : error ? 'error' : same && value === same ? 'same' : peer ? 'peer' : ''
    return {
      value,
      given: isGiven(state, cell),
      notes,
      sameNotes: same ? notes & (1 << same) : 0,
      highlight,
      error,
    }
  })
}

export function cellLabel(cell: CellIndex, view: CellView): string {
  const parts = [`Row ${rowOf(cell) + 1}`, `column ${colOf(cell) + 1}`]
  if (view.value) parts.push(String(view.value))
  else if (view.notes) parts.push(`notes ${DIGITS.filter((d) => view.notes & (1 << d)).join(' ')}`)
  else parts.push('empty')
  if (view.given) parts.push('given')
  if (view.error) parts.push('mistake')
  return parts.join(', ')
}

export function formatTime(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  const h = Math.floor(seconds / 3600)
  const m = Math.floor(seconds / 60) % 60
  const s = String(seconds % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}
