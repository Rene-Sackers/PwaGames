import { describe, expect, it } from 'vitest'
import type { CellIndex, Grid } from '../types'
import { countMines, neighbours } from './grid'
import { solve } from './solver'

const rng = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647
const cellsOf = (flags: Uint8Array) => Array.from(flags.keys()).filter((i) => flags[i])

/** Every layout with this many mines that leaves `start` free. */
function layouts(size: number, count: number, start: CellIndex): CellIndex[][] {
  const result: CellIndex[][] = []
  const pick = (from: number, chosen: CellIndex[]) => {
    if (chosen.length === count) return void result.push(chosen)
    for (let i = from; i < size; i++) if (i !== start) pick(i + 1, [...chosen, i])
  }
  pick(0, [])
  return result
}

/**
 * Solves one layout and compares with every layout that shows the same numbers. An unsound
 * step would differ on one of those: the solver throws when it opens a mine.
 */
function check(grid: Grid, all: CellIndex[][], mines: CellIndex[], start: CellIndex): boolean {
  const { solved, opened, knownMines } = solve(grid, mines, start)
  const counts = countMines(grid, mines)
  const open = cellsOf(opened)
  const same = all.filter((other) => {
    const theirs = countMines(grid, other)
    return open.every((c) => !other.includes(c) && theirs[c] === counts[c])
  })
  const always = (c: CellIndex) => same.every((other) => other.includes(c))
  const never = (c: CellIndex) => same.every((other) => !other.includes(c))
  for (const c of cellsOf(knownMines)) expect(always(c)).toBe(true)
  // Small boards are searched completely, so nothing certain may be left when stuck.
  if (!solved) {
    for (let c = 0; c < opened.length; c++) {
      if (opened[c]) continue
      expect(never(c)).toBe(false)
      expect(always(c)).toBe(!!knownMines[c])
    }
  }
  return solved
}

describe('solver', () => {
  it('is sound and complete on many small boards', () => {
    const random = rng(7)
    let solved = 0
    let stuck = 0
    for (const [cols, rows, count] of [[4, 4, 3], [5, 4, 4], [6, 3, 5], [8, 2, 4], [4, 4, 7]]) {
      const start = Math.floor(random() * cols * rows)
      const all = layouts(cols * rows, count, start)
      for (let i = 0; i < 60; i++) {
        const mines = all[Math.floor(random() * all.length)]
        if (check({ cols, rows }, all, mines, start)) solved++
        else stuck++
      }
    }
    expect(solved).toBeGreaterThan(20)
    expect(stuck).toBeGreaterThan(20)
  })

  it('solves a 1-2-1 style row of overlapping numbers', () => {
    const result = solve({ cols: 5, rows: 3 }, [1, 3], 12)
    expect(result.solved).toBe(true)
    expect(cellsOf(result.knownMines)).toEqual([1, 3])
  })

  it('needs the mine count for a cell no number touches', () => {
    // . 1 * ?   with one mine the last cell is safe, with two it is a mine.
    expect(solve({ cols: 4, rows: 1 }, [2], 0).solved).toBe(true)
    const two = solve({ cols: 4, rows: 1 }, [2, 3], 0)
    expect([two.solved, cellsOf(two.opened)]).toEqual([true, [0, 1]])
  })

  it('leaves boards that need more than the numbers unsolved in simple mode', () => {
    const grid = { cols: 5, rows: 3 }
    expect(solve(grid, [2, 3, 8], 0).solved).toBe(true)
    expect(solve(grid, [2, 3, 8], 0, true).solved).toBe(false)
  })

  it('gets stuck on a 50/50', () => {
    const result = solve({ cols: 4, rows: 2 }, [3], 0)
    expect(result.solved).toBe(false)
    expect(cellsOf(result.knownMines)).toEqual([])
    expect(cellsOf(result.opened)).toEqual([0, 1, 2, 4, 5, 6])
  })

  it('never opens the mines next to a start that shows a number', () => {
    expect(neighbours(0, { cols: 2, rows: 2 })).toHaveLength(3)
    expect(solve({ cols: 2, rows: 2 }, [3], 0).solved).toBe(false)
  })
})
