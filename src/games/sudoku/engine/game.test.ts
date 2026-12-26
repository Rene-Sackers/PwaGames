import { describe, expect, it } from 'vitest'
import * as game from './game'
import { PEERS, boxOf, colOf, rowOf, sameBox, sameLine } from './grid'
import { createPuzzle } from './puzzles'
import { testRng } from './testing'
import type { Digit, SudokuState } from '../types'

const options = { autoRemoveNotes: true }
const { puzzle } = createPuzzle('easy', { rng: testRng(11) })
const start = game.newGame(puzzle)
const open = puzzle.givens.flatMap((g, i) => (g === 0 ? [i] : []))
const given = puzzle.givens.findIndex((g) => g !== 0)
const cell = open[0]
const peer = open.find((c) => PEERS[cell].includes(c))!
const answer = puzzle.solution[cell]
const wrong = ((answer % 9) + 1) as Digit

const solveAll = (state: SudokuState) =>
  open.reduce((s, c) => game.placeValue(s, c, puzzle.solution[c], options), state)

describe('grid', () => {
  it('maps cells to units', () => {
    expect([rowOf(80), colOf(80), boxOf(80), boxOf(30)]).toEqual([8, 8, 8, 4])
    expect(PEERS.every((p) => p.length === 20)).toBe(true)
    expect(sameLine(0, 8) && sameBox(0, 10) && !sameLine(0, 10)).toBe(true)
  })
})

describe('moves', () => {
  it('sets, toggles off and places without toggling', () => {
    const set = game.setValue(start, cell, answer, options)
    expect(set.values[cell]).toBe(answer)
    expect(start.values[cell]).toBe(0)
    expect(game.setValue(set, cell, answer, options).values[cell]).toBe(0)
    expect(game.placeValue(set, cell, answer, options)).toBe(set)
    expect(game.placeValue(set, cell, wrong, options).values[cell]).toBe(wrong)
  })

  it('leaves givens alone', () => {
    expect(game.isGiven(start, given)).toBe(true)
    expect(game.setValue(start, given, 1, options)).toBe(start)
    expect(game.setValue(start, given, puzzle.solution[given], options)).toBe(start)
    expect(game.placeValue(start, given, 1, options)).toBe(start)
    expect(game.toggleNote(start, given, 1)).toBe(start)
    expect(game.clearCell(start, given)).toBe(start)
  })

  it('toggles notes only in empty cells', () => {
    const noted = game.toggleNote(start, cell, 3)
    expect(noted.notes[cell]).toBe(1 << 3)
    expect(game.toggleNote(noted, cell, 3).notes[cell]).toBe(0)
    const filled = game.setValue(noted, cell, answer, options)
    expect(filled.notes[cell]).toBe(0)
    expect(game.toggleNote(filled, cell, 3)).toBe(filled)
    expect(game.clearCell(noted, cell).notes[cell]).toBe(0)
    expect(game.clearCell(start, cell)).toBe(start)
  })

  it('removes peer notes in the same move, and undo/redo restores them', () => {
    let state = game.toggleNote(start, peer, answer)
    state = game.toggleNote(state, cell, 1)
    const placed = game.setValue(state, cell, answer, options)
    expect(placed.notes[peer]).toBe(0)
    expect(game.changedCells(state, placed).sort()).toEqual([cell, peer].sort())
    const undone = game.undo(placed)
    expect(undone.values).toEqual(state.values)
    expect(undone.notes).toEqual(state.notes)
    expect(game.redo(undone)).toEqual(placed)
    expect(game.setValue(state, cell, answer, { autoRemoveNotes: false }).notes[peer]).toBe(1 << answer)
  })

  it('drops redo after a new move and caps history', () => {
    let state = game.undo(game.toggleNote(start, cell, 1))
    expect(game.canRedo(state)).toBe(true)
    state = game.toggleNote(state, cell, 2)
    expect(game.canRedo(state)).toBe(false)
    expect(game.redo(state)).toBe(state)
    for (let i = 0; i < game.MAX_UNDO + 20; i++) state = game.toggleNote(state, cell, 1)
    expect(state.undo).toHaveLength(game.MAX_UNDO)
    expect(game.undo(start)).toBe(start)
  })

  it('is final once solved', () => {
    const solved = solveAll(start)
    expect(solved.status).toBe('solved')
    expect(game.canUndo(solved)).toBe(false)
    expect(game.undo(solved)).toBe(solved)
    expect(game.clearCell(solved, cell)).toBe(solved)
    expect(game.setValue(solved, cell, answer, options)).toBe(solved)
    expect(game.addElapsed(solved, 1000)).toBe(solved)
    const reset = game.resetPuzzle(game.addElapsed(start, 5))
    expect(reset).toEqual({ ...start, elapsedMs: 5 })
    expect(game.resetPuzzle(solved).status).toBe('playing')
  })
})

describe('queries', () => {
  it('reports counts, progress and changes', () => {
    const solved = solveAll(start)
    expect(Object.values(game.remainingCounts(solved))).toEqual(new Array(9).fill(0))
    expect(game.progress(start)).toBe(0)
    expect(game.progress(solved)).toBe(1)
    expect(game.progress(game.setValue(start, cell, wrong, options))).toBeCloseTo(1 / open.length)
    expect(game.changedCells(start, start)).toEqual([])
  })

  it('finds conflicts and mistakes', () => {
    const digit = puzzle.givens[given] as Digit
    const clash = open.find((c) => PEERS[given].includes(c))!
    const state = game.setValue(start, clash, digit, options)
    expect(game.findConflicts(state)).toEqual(new Set([given, clash]))
    expect(game.findMistakes(state)).toEqual(new Set([clash]))
    expect(game.findConflicts(start).size).toBe(0)
  })
})
