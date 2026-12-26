import { describe, expect, it } from 'vitest'
import { LEVELS } from '../types'
import type { Grid } from '../types'
import { generateMines } from './generator'
import { neighbours } from './grid'
import { solve } from './solver'

const testRng = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647

function verify(grid: Grid & { mineCount: number }, start: number, seed: number, simple = false) {
  const mines = generateMines(grid, start, { rng: testRng(seed), simple })
  const zone = [start, ...neighbours(start, grid)]
  expect(mines.some((m) => zone.includes(m))).toBe(false)
  expect(mines).toEqual([...new Set(mines)].sort((a, b) => a - b))
  expect(mines.every((m) => m >= 0 && m < grid.cols * grid.rows)).toBe(true)
  expect(solve(grid, mines, start, simple).solved).toBe(true)
  return mines
}

describe('generator', () => {
  it('makes solvable boards with the exact count for every level, shape and start', () => {
    let seed = 1
    for (const { short, long, density, simple } of LEVELS) {
      for (const [cols, rows] of [[short, long], [long, short], [8, 30], [15, 9]]) {
        const mineCount = Math.round(cols * rows * density)
        // Corner, edge and middle.
        for (const start of [0, cols - 1, Math.floor(cols / 2), cols * (rows >> 1) + (cols >> 1)]) {
          expect(verify({ cols, rows, mineCount }, start, seed++, simple)).toHaveLength(mineCount)
        }
      }
    }
  })

  it('gives the same board for the same seed', () => {
    const grid = { cols: 16, rows: 30, mineCount: 99 }
    expect(verify(grid, 200, 42)).toEqual(verify(grid, 200, 42))
    expect(verify(grid, 200, 43)).not.toEqual(verify(grid, 200, 42))
  })

  it('copes with tiny boards and more mines than fit', () => {
    for (let cols = 1; cols <= 5; cols++) {
      for (let rows = 1; rows <= 5; rows++) {
        for (const mineCount of [0, 1, 4, 12, 100]) {
          const mines = verify({ cols, rows, mineCount }, (cols * rows) >> 1, cols * 100 + rows * 10 + mineCount)
          expect(mines.length).toBeLessThanOrEqual(mineCount)
        }
      }
    }
  })

  it('gives up mines rather than the guarantee on an impossible density', () => {
    const mines = verify({ cols: 12, rows: 12, mineCount: 100 }, 66, 5)
    expect(mines.length).toBeLessThanOrEqual(100)
  })
})
