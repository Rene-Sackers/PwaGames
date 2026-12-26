import { CELL_COUNT, boxOf, colOf, rowOf } from './grid'
import type { CellValue, Digit } from '../types'

/** Candidate masks use bit `1 << digit`, like notes. */
export const ALL_CANDIDATES = 0b1111111110

export function bitCount(mask: number): number {
  let n = 0
  for (; mask; mask &= mask - 1) n++
  return n
}

export const lowestDigit = (mask: number): Digit => (31 - Math.clz32(mask & -mask)) as Digit

interface Search {
  count: number
  solution: Digit[] | null
}

function search(givens: readonly number[], limit: number, rng?: () => number): Search {
  const result: Search = { count: 0, solution: null }
  const grid = givens.slice()
  const rows = new Array<number>(9).fill(0)
  const cols = new Array<number>(9).fill(0)
  const boxes = new Array<number>(9).fill(0)
  const empty: number[] = []
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    const digit = grid[cell]
    if (!digit) {
      empty.push(cell)
      continue
    }
    const bit = 1 << digit
    if ((rows[rowOf(cell)] | cols[colOf(cell)] | boxes[boxOf(cell)]) & bit) return result
    rows[rowOf(cell)] |= bit
    cols[colOf(cell)] |= bit
    boxes[boxOf(cell)] |= bit
  }

  const step = (depth: number): void => {
    if (depth === empty.length) {
      result.count++
      result.solution ??= grid.slice() as Digit[]
      return
    }
    // Branch on the most constrained cell.
    let best = depth
    let bestMask = 0
    let bestCount = 10
    for (let i = depth; i < empty.length && bestCount > 1; i++) {
      const cell = empty[i]
      const mask = ALL_CANDIDATES & ~(rows[rowOf(cell)] | cols[colOf(cell)] | boxes[boxOf(cell)])
      const count = bitCount(mask)
      if (count < bestCount) {
        best = i
        bestMask = mask
        bestCount = count
      }
    }
    const cell = empty[best]
    empty[best] = empty[depth]
    empty[depth] = cell
    const r = rowOf(cell)
    const c = colOf(cell)
    const b = boxOf(cell)
    while (bestMask && result.count < limit) {
      let bit = bestMask & -bestMask
      if (rng) {
        let rest = bestMask
        for (let skip = Math.floor(rng() * bitCount(bestMask)); skip > 0; skip--) rest &= rest - 1
        bit = rest & -rest
      }
      bestMask &= ~bit
      grid[cell] = lowestDigit(bit)
      rows[r] |= bit
      cols[c] |= bit
      boxes[b] |= bit
      step(depth + 1)
      rows[r] &= ~bit
      cols[c] &= ~bit
      boxes[b] &= ~bit
    }
    grid[cell] = 0
    empty[depth] = empty[best]
    empty[best] = cell
  }

  step(0)
  return result
}

/** Returns a solution, or null when there is none. With `rng`, digits are tried in random order. */
export function solve(givens: readonly (CellValue | number)[], rng?: () => number): Digit[] | null {
  return search(givens, 1, rng).solution
}

/** Number of solutions, counting stops at `limit`. */
export function countSolutions(givens: readonly (CellValue | number)[], limit = 2): number {
  return search(givens, limit).count
}
