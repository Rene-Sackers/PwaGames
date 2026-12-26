import { describe, expect, it } from 'vitest'
import { CLOSED, FLAG, OPEN } from '../types'
import { canRedo, canUndo, minesLeft, newGame, openAround, openCell, redo, retry, startGame, toggleFlag, undo } from './game'

// 5 x 4, mines in the right column at rows 0 and 3:
//   . . . 1 *
//   . . . 1 1
//   . . . 1 1
//   . . . 1 *
const started = () => startGame(newGame('easy', { cols: 5, rows: 4 }), 0, [4, 19])

describe('minesweeper rules', () => {
  it('opens the empty area with its numbers and cannot undo the start', () => {
    const state = started()
    expect(state.cells.filter((c) => c === OPEN)).toHaveLength(16)
    expect([state.status, state.mineCount, canUndo(state)]).toEqual(['playing', 2, false])
  })

  it('wins when every safe cell is open', () => {
    const state = openCell(openCell(started(), 9), 14)
    expect(state.status).toBe('won')
    expect(canUndo(state)).toBe(false)
  })

  it('continues after a mine, but as an assisted game', () => {
    const before = started()
    const lost = openCell(before, 4)
    expect([lost.status, lost.exploded, lost.cells]).toEqual(['lost', [4], before.cells])
    expect(openCell(lost, 9)).toBe(lost)
    const back = undo(lost)
    expect([back.status, back.exploded, back.assisted, canRedo(back)]).toEqual(['playing', [], true, false])
  })

  it('protects flagged cells and counts them', () => {
    const state = toggleFlag(started(), 4)
    expect([state.cells[4], minesLeft(state)]).toEqual([FLAG, 1])
    expect(openCell(state, 4)).toBe(state)
    expect(toggleFlag(state, 4).cells[4]).toBe(CLOSED)
  })

  it('opens around a number only when its flags are complete', () => {
    const state = started()
    expect(openAround(state, 3)).toBe(state)
    expect(openAround(toggleFlag(state, 4), 3).cells[9]).toBe(OPEN)
    expect(openAround(toggleFlag(state, 9), 3).exploded).toEqual([4])
  })

  it('undoes and redoes moves', () => {
    const state = openCell(started(), 9)
    const back = undo(state)
    expect(back.cells[9]).toBe(CLOSED)
    expect(redo(back).cells).toEqual(state.cells)
    expect(canRedo(toggleFlag(back, 4))).toBe(false)
  })

  it('retries the same board', () => {
    const again = retry(openCell(started(), 4))
    expect([again.status, again.mines, again.assisted, again.cells]).toEqual(['playing', [4, 19], true, started().cells])
  })
})
