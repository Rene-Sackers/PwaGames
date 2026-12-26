import type { CellIndex } from '../types'

export const CELL_COUNT = 81

export const rowOf = (cell: CellIndex): number => Math.floor(cell / 9)
export const colOf = (cell: CellIndex): number => cell % 9
export const boxOf = (cell: CellIndex): number => Math.floor(rowOf(cell) / 3) * 3 + Math.floor(colOf(cell) / 3)

export const sameBox = (a: CellIndex, b: CellIndex): boolean => boxOf(a) === boxOf(b)
/** Whether two cells share a row or a column. */
export const sameLine = (a: CellIndex, b: CellIndex): boolean => rowOf(a) === rowOf(b) || colOf(a) === colOf(b)

export const CELLS: readonly CellIndex[] = Array.from({ length: CELL_COUNT }, (_, i) => i)

const unit = (of: (cell: CellIndex) => number) =>
  Array.from({ length: 9 }, (_, n) => CELLS.filter((cell) => of(cell) === n))

export const ROWS: readonly (readonly CellIndex[])[] = unit(rowOf)
export const COLS: readonly (readonly CellIndex[])[] = unit(colOf)
export const BOXES: readonly (readonly CellIndex[])[] = unit(boxOf)
/** Boxes first: a hidden single in a box is the easiest one to spot. */
export const UNITS: readonly (readonly CellIndex[])[] = [...BOXES, ...ROWS, ...COLS]

/** The 20 other cells that may not hold the same digit as a cell. */
export const PEERS: readonly (readonly CellIndex[])[] = CELLS.map((cell) =>
  CELLS.filter((other) => other !== cell && (sameLine(cell, other) || sameBox(cell, other))),
)

/** Parses 81 characters; anything but 1-9 is empty. */
export function parseGrid(text: string): number[] {
  return CELLS.map((i) => {
    const code = text.charCodeAt(i) - 48
    return code >= 1 && code <= 9 ? code : 0
  })
}

export const formatGrid = (grid: readonly number[]): string => grid.join('')
