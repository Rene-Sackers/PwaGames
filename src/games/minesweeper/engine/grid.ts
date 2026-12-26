import type { CellIndex, Grid } from '../types'

/** The up to 8 cells around `cell`. */
export function neighbours(cell: CellIndex, { cols, rows }: Grid): CellIndex[] {
  const col = cell % cols
  const row = Math.floor(cell / cols)
  const result: CellIndex[] = []
  for (let r = Math.max(0, row - 1); r <= Math.min(rows - 1, row + 1); r++) {
    for (let c = Math.max(0, col - 1); c <= Math.min(cols - 1, col + 1); c++) {
      if (r !== row || c !== col) result.push(r * cols + c)
    }
  }
  return result
}

/** For every cell the number of mines around it. */
export function countMines(grid: Grid, mines: readonly CellIndex[]): number[] {
  const counts = new Array<number>(grid.cols * grid.rows).fill(0)
  for (const mine of mines) for (const cell of neighbours(mine, grid)) counts[cell]++
  return counts
}
