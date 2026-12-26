import { describe, expect, it } from 'vitest'
import { newGame } from '../engine/game'
import { EAST, NORTH, SOUTH, WEST } from '../types'
import { cellLabel, computeView } from './viewState'

describe('view', () => {
  it('marks source, destinations and water', () => {
    const state = newGame('easy', { cols: 3, rows: 1, tiles: [EAST, EAST | WEST, NORTH], source: 0, destinations: [2] })
    expect(computeView(state).map((v) => [v.kind, v.wet])).toEqual([['source', true], ['pipe', true], ['destination', false]])
  })

  it('labels a cell', () => {
    expect(cellLabel(1, 2, { kind: 'pipe', openings: NORTH | EAST, wet: true })).toBe('Row 2, column 3, bend, up and right, with water')
    expect(cellLabel(0, 0, { kind: 'destination', openings: WEST, wet: false })).toBe('Row 1, column 1, destination, left, dry')
    expect(cellLabel(0, 0, { kind: 'pipe', openings: NORTH | EAST | SOUTH, wet: false })).toBe('Row 1, column 1, tee, up, right and down, dry')
    expect(cellLabel(0, 0, { kind: 'pipe', openings: 0, wet: false })).toBe('Row 1, column 1, empty')
  })
})
