import { describe, expect, it } from 'vitest'
import { CLOSED, FLAG, OPEN } from '../types'
import { canHold, hapticFor, holdAction, releaseKind, strokeAction, tapAction } from './gestures'

describe('releaseKind', () => {
  const release = (pointerType: string, moved: number, held = false) => ({ pointerType, moved, held })

  it('lets a finger tap but not drag', () => {
    expect(releaseKind(release('touch', 0.2), true)).toBe('tap')
    expect(releaseKind(release('touch', 0.8), true)).toBeNull()
  })

  it('takes a longer pen movement as a stroke, if enabled', () => {
    expect(releaseKind(release('pen', 0.45), true)).toBe('stroke')
    expect(releaseKind(release('pen', 0.3), true)).toBe('tap')
    expect(releaseKind(release('pen', 0.45), false)).toBe('tap')
    expect(releaseKind(release('pen', 2), false)).toBeNull()
  })

  it('does nothing after a long press', () => {
    expect(releaseKind(release('touch', 0, true), true)).toBeNull()
    expect(releaseKind(release('pen', 0.5, true), true)).toBeNull()
  })
})

describe('actions', () => {
  it('opens the first cell whatever the mode or gesture', () => {
    expect(tapAction('ready', CLOSED, true, true)).toBe('start')
    expect(strokeAction('ready')).toBe('start')
  })

  it('follows the mode on covered cells and opens around numbers', () => {
    expect(tapAction('playing', CLOSED, false, true)).toBe('open')
    expect(tapAction('playing', FLAG, true, true)).toBe('flag')
    expect(tapAction('playing', OPEN, true, true)).toBe('openAround')
    expect(tapAction('playing', OPEN, false, false)).toBeNull()
    expect(tapAction('lost', CLOSED, false, true)).toBeNull()
  })

  it('holds for the opposite, on covered cells only', () => {
    expect(holdAction(false)).toBe('flag')
    expect(holdAction(true)).toBe('open')
    expect(canHold('playing', FLAG)).toBe(true)
    expect(canHold('playing', OPEN)).toBe(false)
    expect(canHold('ready', CLOSED)).toBe(false)
  })
})

describe('haptics', () => {
  it('tells opening, flags, a mine and winning apart', () => {
    expect([hapticFor('open', 'playing'), hapticFor('flag', 'playing')]).toEqual(['tick', 'firm'])
    expect([hapticFor('openAround', 'lost'), hapticFor('open', 'won')]).toEqual(['failure', 'success'])
  })
})
