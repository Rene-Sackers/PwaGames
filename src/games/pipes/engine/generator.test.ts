import { describe, expect, it } from 'vitest'
import { LEVELS } from '../types'
import type { Grid, Level } from '../types'
import { buildPuzzle, generatePuzzle } from './generator'
import { flow, isSolved, neighbour, opposite, SIDES, turned } from './grid'

const testRng = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647

const openingCount = (openings: number) => SIDES.filter((side) => openings & side).length

function verify(level: Level, grid: Grid, random: () => number) {
  const { puzzle, solution, network } = buildPuzzle(level, grid, random)
  const { tiles, source, destinations } = puzzle
  const size = grid.cols * grid.rows
  const solved = { ...puzzle, tiles: solution }
  expect(tiles).toHaveLength(size)
  expect(isSolved(solved)).toBe(true)
  // Every block can be turned into place, and none is a cross.
  tiles.forEach((openings, cell) => {
    const turns = [openings, turned(openings, 1), turned(turned(openings, 1), 1), turned(openings, -1)]
    expect(turns).toContain(solution[cell])
    expect(openingCount(openings)).toBeLessThan(4)
  })
  // The hidden network has no loose ends other than the destinations and maybe the source.
  for (const cell of network) {
    for (const side of SIDES.filter((s) => solution[cell] & s)) {
      const next = neighbour(cell, side, grid)!
      expect(network).toContain(next)
      expect(solution[next] & opposite(side)).toBeTruthy()
    }
    if (cell !== source && openingCount(solution[cell]) === 1) expect(destinations).toContain(cell)
  }
  expect(new Set(destinations).size).toBe(destinations.length)
  expect(destinations.length).toBeGreaterThanOrEqual(2)
  expect(destinations).not.toContain(source)
  for (const cell of destinations) expect(openingCount(tiles[cell])).toBe(1)
  const wet = flow(puzzle)
  expect(destinations.some((d) => wet.has(d))).toBe(false)
  return { puzzle, solution, network }
}

describe('generator', () => {
  it('makes solvable, unsolved puzzles with the asked mix on every level and shape', () => {
    let seed = 1
    for (const { id, short, long, destinations, gaps } of LEVELS) {
      for (const [cols, rows] of [[short, long], [long, short], [8, 11], [6, 20], [6, 6]]) {
        for (let i = 0; i < 3; i++) {
          const size = cols * rows
          const { puzzle, solution, network } = verify(id, { cols, rows }, testRng(seed++ * 7919))
          expect(puzzle.destinations).toHaveLength(Math.max(2, Math.round(size * destinations)))
          expect(solution.filter((t) => !t)).toHaveLength(Math.round(size * gaps))
          expect(network.length).toBeGreaterThan(size * 0.3)
          expect(network.length).toBeLessThan(size * 0.7)
        }
      }
    }
  })

  it('gives the same puzzle for the same seed', () => {
    const grid = { cols: 9, rows: 12 }
    expect(generatePuzzle('medium', grid, testRng(42))).toEqual(generatePuzzle('medium', grid, testRng(42)))
    expect(generatePuzzle('medium', grid, testRng(43))).not.toEqual(generatePuzzle('medium', grid, testRng(42)))
  })

  it('ends with a playable puzzle even when chance never varies', () => {
    for (const value of [0, 0.5, 0.999999]) {
      for (const { id } of LEVELS) verify(id, { cols: 6, rows: 20 }, () => value)
    }
  })
})
