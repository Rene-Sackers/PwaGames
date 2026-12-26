import { expect, it } from 'vitest'
import { newGame, startGame, toggleFlag } from '../engine/game'
import { cellLabel, computeView, formatTime } from './viewState'

// 3x3 with mines in two corners of the last row.
const playing = startGame(newGame('easy', { cols: 3, rows: 3 }), 0, [6, 8])

it('shows numbers, covered cells and flags', () => {
  expect(computeView(toggleFlag(playing, 7))).toEqual([0, 0, 0, 1, 2, 1, 'closed', 'flag', 'closed'])
})

it('shows mines, wrong flags and the opened mine once lost', () => {
  const lost = { ...toggleFlag(toggleFlag(playing, 7), 8), exploded: [6], status: 'lost' as const }
  expect(computeView(lost).slice(6)).toEqual(['boom', 'wrong', 'flag'])
})

it('shows every mine as a flag once won', () => {
  expect(computeView({ ...playing, status: 'won' }).slice(6)).toEqual(['flag', 'closed', 'flag'])
})

it('labels cells and formats times', () => {
  expect(cellLabel(0, 1, 3)).toBe('Row 1, column 2, number 3')
  expect(cellLabel(2, 0, 'flag')).toBe('Row 3, column 1, flagged')
  expect(formatTime(65000)).toBe('1:05')
})
