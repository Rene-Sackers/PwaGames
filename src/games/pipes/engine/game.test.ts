import { describe, expect, it } from 'vitest'
import { EAST, NORTH, SOUTH, WEST } from '../types'
import type { Puzzle } from '../types'
import { addElapsed, canRedo, canUndo, newGame, reached, redo, turnBlock, undo } from './game'
import { flow, neighbour, turned } from './grid'

/** Source, straight, destination; below them an unused bend, a gap and a second destination. */
const puzzle: Puzzle = {
  cols: 3,
  rows: 2,
  tiles: [EAST, NORTH | SOUTH, WEST | SOUTH, NORTH | EAST, 0, WEST],
  source: 0,
  destinations: [5],
}
const game = () => newGame('easy', puzzle)

describe('grid', () => {
  it('turns openings both ways', () => {
    expect([NORTH, EAST, SOUTH, WEST].map((side) => turned(side, 1))).toEqual([EAST, SOUTH, WEST, NORTH])
    for (let openings = 0; openings < 16; openings++) expect(turned(turned(openings, 1), -1)).toBe(openings)
  })

  it('stops at the edges', () => {
    expect([NORTH, EAST, SOUTH, WEST].map((side) => neighbour(2, side, puzzle))).toEqual([null, null, 5, 1])
  })

  it('only flows where both pipes open to each other', () => {
    expect([...flow(puzzle)]).toEqual([0])
    expect([...flow(turnBlock(game(), 1, 1))]).toEqual([0, 1, 2])
  })
})

describe('game', () => {
  it('is won once every destination has water', () => {
    const almost = turnBlock(game(), 1, 1)
    expect([almost.status, reached(almost)]).toEqual(['playing', 0])
    const won = turnBlock(almost, 5, 1)
    expect([won.status, reached(won), won.undo.length]).toEqual(['won', 1, 2])
    expect(turnBlock(won, 5, 1)).toBe(won)
    expect([canUndo(won), undo(won) === won, addElapsed(won, 5) === won]).toEqual([false, true, true])
  })

  it('ignores a cell without a pipe', () => {
    const state = game()
    expect(turnBlock(state, 4, 1)).toBe(state)
  })

  it('undoes and redoes turns in both directions', () => {
    const start = game()
    const moved = turnBlock(turnBlock(start, 3, -1), 5, -1)
    const back = undo(undo(moved))
    expect(back.tiles).toEqual(start.tiles)
    expect(canUndo(back)).toBe(false)
    expect(redo(redo(back))).toEqual(moved)
    expect(canRedo(turnBlock(back, 0, 1))).toBe(false)
  })
})
