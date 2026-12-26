import { describe, expect, it } from 'vitest'
import { LEVELS } from '../games/minesweeper/types'
import { chooseGrid, computeLayout, fromView, toView } from './boardLayout'

const [easy, medium, hard, expert] = LEVELS
const phone = { width: 360, height: 584, rem: 16 }

describe('chooseGrid', () => {
  it('gives a small phone about 9x13', () => {
    expect(chooseGrid(phone, easy)).toEqual({ cols: 9, rows: 13 })
    expect(chooseGrid(phone, expert)).toEqual({ cols: 9, rows: 13 })
  })

  it('puts the long side along a wide screen', () => {
    expect(chooseGrid({ width: 1180, height: 764, rem: 18 }, easy)).toEqual({ cols: 13, rows: 9 })
  })

  it('reaches the level caps on a large tablet', () => {
    const tablet = { width: 1404, height: 1800, rem: 23 }
    expect(chooseGrid(tablet, medium)).toEqual({ cols: 13, rows: 18 })
    expect(chooseGrid(tablet, hard)).toEqual({ cols: 16, rows: 22 })
    expect(chooseGrid(tablet, expert)).toEqual({ cols: 16, rows: 30 })
  })

  it('keeps at least 8 cells on a side of a low screen', () => {
    const grid = chooseGrid({ width: 740, height: 304, rem: 16 }, expert)
    expect(grid.rows).toBe(8)
    expect(computeLayout({ width: 740, height: 304, rem: 16 }, grid).mode).toBe('beside')
  })
})

describe('computeLayout', () => {
  it('fits a new board with cells of at least 38 px', () => {
    const layout = computeLayout(phone, chooseGrid(phone, easy))
    expect(layout).toMatchObject({ mode: 'below', transposed: false })
    expect(layout.cell).toBeGreaterThanOrEqual(38)
  })

  it('transposes after a rotation and stays inside the screen', () => {
    const turned = { width: 640, height: 304, rem: 16 }
    const layout = computeLayout(turned, { cols: 9, rows: 13 })
    expect(layout).toMatchObject({ transposed: true, cols: 13, rows: 9, mode: 'beside' })
    for (const box of [layout.board, layout.tools]) {
      expect(box.x + box.width).toBeLessThanOrEqual(turned.width)
      expect(box.y + box.height).toBeLessThanOrEqual(turned.height)
    }
  })

  it('shrinks the cells of a large board on a small screen', () => {
    const layout = computeLayout(phone, { cols: 16, rows: 30 })
    expect(layout.board.height).toBeLessThanOrEqual(phone.height)
    expect(layout.cell).toBeLessThan(38)
  })
})

it('maps board cells to the screen and back', () => {
  const grid = { cols: 3, rows: 2 }
  expect([0, 1, 2, 3, 4, 5].map((cell) => toView(cell, grid, true))).toEqual([0, 2, 4, 1, 3, 5])
  for (let cell = 0; cell < 6; cell++) expect(fromView(toView(cell, grid, true), grid, true)).toBe(cell)
})
