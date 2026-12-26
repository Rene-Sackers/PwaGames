import { describe, expect, it } from 'vitest'
import { newGame, placeValue, toggleNote } from '../engine/game'
import { solve } from '../engine/solver'
import { parseGrid } from '../engine/grid'
import type { CellValue, Digit } from '../types'
import { cellLabel, computeView, formatTime } from './viewState'
import type { ViewOptions } from './viewState'

const givens = parseGrid('53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79') as CellValue[]
const start = newGame({ difficulty: 'easy', givens, solution: solve(givens) as Digit[] })
const all: ViewOptions = { highlightLines: true, highlightBox: true, highlightSame: true, mistakes: 'conflicts' }

describe('computeView', () => {
  it('highlights the selection, its peers and equal digits', () => {
    const state = toggleNote(start, 80 - 6, 5)
    const view = computeView(state, { cell: 0, digit: null }, all)
    expect(view[0].highlight).toBe('selected')
    expect(view[2].highlight).toBe('peer')
    expect(view[20].highlight).toBe('peer')
    expect(view[40].highlight).toBe('')
    expect(view[80 - 6].sameNotes).toBe(1 << 5)
    expect(view.filter((v) => v.highlight === 'same').every((v) => v.value === 5)).toBe(true)
  })

  it('follows each highlight setting', () => {
    const off = { ...all, highlightLines: false, highlightBox: false, highlightSame: false }
    const view = computeView(start, { cell: 0, digit: null }, off)
    expect(view.filter((v) => v.highlight !== '')).toHaveLength(1)
  })

  it('ranks selected over error over same over peer, keeping the error flag', () => {
    const state = placeValue(start, 2, 5, { autoRemoveNotes: true })
    const onError = computeView(state, { cell: 2, digit: null }, all)
    expect(onError[2]).toMatchObject({ highlight: 'selected', error: true })
    expect(onError[0]).toMatchObject({ highlight: 'error', error: true, given: true })
    expect(computeView(state, { cell: 2, digit: null }, { ...all, mistakes: 'off' })[0].highlight).toBe('same')
  })

  it('compares with the solution when asked, leaving givens alone', () => {
    const state = placeValue(start, 2, 5, { autoRemoveNotes: true })
    const view = computeView(state, { cell: null, digit: null }, { ...all, mistakes: 'solution' })
    expect(view[2].error).toBe(true)
    expect(view[0].error).toBe(false)
  })

  it('highlights a digit without a selection', () => {
    const view = computeView(start, { cell: null, digit: 5 }, all)
    expect(view[0].highlight).toBe('same')
  })
})

describe('text', () => {
  it('labels cells and formats times', () => {
    const view = computeView(start, { cell: null, digit: null }, all)
    expect(cellLabel(0, view[0])).toBe('Row 1, column 1, 5, given')
    expect(formatTime(65_900)).toBe('1:05')
    expect(formatTime(3_600_000)).toBe('1:00:00')
  })
})
