import { describe, expect, it } from 'vitest'
import { cellAt, strokeBelongsTo } from './geometry'
import { computeLayout } from './layout'

const layout = computeLayout({ width: 400, height: 700, rem: 16, thin: 1, thick: 2 })
const { cell, offsets } = layout
const stroke = (...points: [number, number][]) => points.map(([x, y]) => ({ x, y, t: 0 }))

describe('ink assignment', () => {
  it('finds the cell under a point, also outside the board', () => {
    expect(cellAt(offsets[0] + 1, offsets[0] + 1, layout)).toBe(0)
    expect(cellAt(offsets[4] + cell / 2, offsets[2] + cell / 2, layout)).toBe(22)
    expect(cellAt(-50, 10_000, layout)).toBe(72)
  })

  it('keeps an overshooting stroke, judged by its centre', () => {
    const x = offsets[1] + cell / 2
    const y = offsets[0] + cell / 2
    expect(strokeBelongsTo(stroke([x - cell, y], [x + cell, y]), 1, layout, [])).toBe(true)
    expect(strokeBelongsTo(stroke([x + 0.6 * cell, y], [x + 1.2 * cell, y]), 1, layout, [])).toBe(false)
  })

  // Cell 40 is in the middle; `at` takes fractions of that cell.
  const at = (x: number, y: number): [number, number] => [offsets[4] + x * cell, offsets[4] + y * cell]
  const belongs = (next: [number, number][], ...ink: [number, number][][]) =>
    strokeBelongsTo(
      stroke(...next.map(([x, y]) => at(x, y))),
      40,
      layout,
      ink.map((points) => stroke(...points.map(([x, y]) => at(x, y)))),
    )

  it('leaves a detached stroke just inside a neighbour to that neighbour', () => {
    const seven: [number, number][] = [[0.3, 0.2], [0.7, 0.2], [0.4, 0.8]]
    for (const near of [0.1, 0.15, 0.2]) {
      expect(belongs([[1 + near, 0.2], [1 + near, 0.8]], seven)).toBe(false)
      expect(belongs([[-near, 0.2], [-near, 0.8]], seven)).toBe(false)
      expect(belongs([[0.5, 1 + near], [0.5, 1 + near + 0.05]], seven)).toBe(false)
      expect(belongs([[0.5, -near - 0.05], [0.5, -near]], seven)).toBe(false)
    }
  })

  it('joins a stroke of a digit written across an edge', () => {
    // Right: the stem of a 4. Left: the upright of a 5 after its bowl. Top: its bar. Bottom: a crossbar.
    expect(belongs([[1.1, 0.2], [1.1, 0.9]], [[0.9, 0.2], [0.6, 0.6], [1.2, 0.6]])).toBe(true)
    expect(belongs([[-0.1, 0.1], [-0.1, 0.5]], [[-0.1, 0.5], [0.4, 0.6], [-0.2, 0.9]])).toBe(true)
    expect(belongs([[0.3, -0.1], [0.7, -0.1]], [[0.3, -0.1], [0.3, 0.4], [0.6, 0.7]])).toBe(true)
    expect(belongs([[0.3, 1.1], [0.7, 1.1]], [[0.7, 0.6], [0.45, 1.3]])).toBe(true)
  })
})

describe('layout', () => {
  it.each([
    [320, 500], [360, 570], [820, 1100], [1180, 740], [740, 290], [568, 260], [1404, 1780], [2200, 1570],
  ])('fits %ix%i without overlap', (width, height) => {
    const l = computeLayout({ width, height, rem: 16, thin: 1, thick: 4 })
    const boxes = [l.board, l.numbers, l.tools]
    for (const [i, a] of boxes.entries()) {
      expect(a.x >= 0 && a.y >= 0 && a.x + a.width <= width && a.y + a.height <= height).toBe(true)
      expect([a.x, a.y, a.width, a.height].every(Number.isInteger)).toBe(true)
      for (const b of boxes.slice(i + 1)) {
        expect(a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height).toBe(false)
      }
    }
  })
})
