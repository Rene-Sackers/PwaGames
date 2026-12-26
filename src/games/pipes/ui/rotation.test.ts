import { describe, expect, it } from 'vitest'
import { neighbour, opposite, SIDES } from '../engine/grid'
import { fromScreen, screenOpenings, toScreen } from './rotation'

const grid = { cols: 4, rows: 6 }
const screen = { cols: 6, rows: 4 }
const cells = Array.from({ length: grid.cols * grid.rows }, (_, cell) => cell)

describe('rotated board', () => {
  it('maps there and back', () => {
    for (const rotated of [false, true]) {
      expect(new Set(cells.map((c) => toScreen(c, grid, rotated))).size).toBe(cells.length)
      for (const c of cells) expect(fromScreen(toScreen(c, grid, rotated), grid, rotated)).toBe(c)
    }
  })

  it('turns clockwise: the first row becomes the last column', () => {
    expect(toScreen(0, grid, true)).toBe(5)
    expect(toScreen(3, grid, true)).toBe(23)
  })

  it('keeps neighbours connected on screen', () => {
    for (const cell of cells) {
      for (const side of SIDES) {
        const next = neighbour(cell, side, grid)
        const shown = neighbour(toScreen(cell, grid, true), screenOpenings(side, true), screen)
        expect(shown).toBe(next === null ? null : toScreen(next, grid, true))
        expect(screenOpenings(opposite(side), true)).toBe(opposite(screenOpenings(side, true)))
      }
    }
  })
})
