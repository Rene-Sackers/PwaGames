import { describe, expect, it } from 'vitest'
import type { KeyValueStore } from '../../../core/storage'
import { CLOSED, FLAG, OPEN } from '../types'
import type { MinesweeperState } from '../types'
import { MAX_UNDO, addElapsed, newGame, openCell, redo, startGame, toggleFlag, undo } from './game'
import { loadGame, loadStats, recordStarted, recordWon, saveGame } from './persistence'

function memoryStore(): KeyValueStore {
  const data = new Map<string, string>()
  return {
    get: <T>(key: string) => (data.has(key) ? (JSON.parse(data.get(key)!) as T) : null),
    set: (key, value) => void data.set(key, JSON.stringify(value)),
    remove: (key) => void data.delete(key),
  }
}

// 5 x 4, mines in the right column at rows 0 and 3; cells 9 and 14 stay closed.
const ready = newGame('easy', { cols: 5, rows: 4 })
const started = () => startGame(ready, 0, [4, 19])
const playing = () => addElapsed(undo(toggleFlag(toggleFlag(toggleFlag(started(), 4), 19), 19)), 1234)
const lost = () => openCell(redo(playing()), 19)
const won = () => openCell(openCell(started(), 9), 14)

function roundTrip(state: MinesweeperState): MinesweeperState | null {
  const store = memoryStore()
  saveGame(store, state)
  return loadGame(store)
}

describe('saved game', () => {
  it('round-trips in every status', () => {
    const states = [ready, playing(), lost(), won(), undo(lost())]
    expect(states.map((s) => s.status)).toEqual(['ready', 'playing', 'lost', 'won', 'playing'])
    for (const state of states) expect(roundTrip(state)).toEqual(state)
    expect(loadGame(memoryStore())).toBeNull()
  })

  it('rejects corrupt data without throwing', () => {
    const store = memoryStore()
    saveGame(store, playing())
    const good = store.get<Record<string, unknown>>('game')!
    const cells = good.cells as string
    const withCell = (i: number, c: number) => cells.slice(0, i) + c + cells.slice(i + 1)
    expect(playing().redo.length).toBeGreaterThan(0)
    const broken: unknown[] = [
      42,
      'x',
      [],
      {},
      { ...good, version: 2 },
      { ...good, level: 'impossible' },
      { ...good, cols: 6 },
      { ...good, cols: 1e6, rows: 1e6 },
      { ...good, mineCount: 3 },
      { ...good, mines: [19, 4] },
      { ...good, mines: [4, 4] },
      { ...good, mines: [4, 20] },
      { ...good, mines: [0, 19] },
      { ...good, mines: [], mineCount: 0 },
      { ...good, start: null },
      { ...good, start: 20 },
      { ...good, start: 9 },
      { ...good, cells: cells.slice(1) },
      { ...good, cells: withCell(9, 3) },
      { ...good, cells: withCell(19, OPEN) },
      { ...good, cells: withCell(4, CLOSED) },
      { ...good, exploded: [9] },
      { ...good, exploded: [4] },
      { ...good, undo: [[]] },
      { ...good, undo: [[9, CLOSED]] },
      { ...good, undo: [[9, CLOSED, FLAG]] },
      { ...good, undo: [[0, CLOSED, OPEN]] },
      { ...good, redo: [[19, CLOSED, OPEN]] },
      { ...good, redo: [[9, OPEN, CLOSED]] },
      { ...good, redo: [[9, CLOSED, FLAG, 9, CLOSED, FLAG]] },
      { ...good, undo: new Array(MAX_UNDO + 1).fill([9, CLOSED, FLAG]) },
      { ...good, elapsedMs: -1 },
      { ...good, elapsedMs: null },
      { ...good, assisted: 'no' },
    ]
    for (const data of broken) {
      store.set('game', data)
      expect(loadGame(store), JSON.stringify(data)).toBeNull()
    }
  })

  it('derives the status instead of trusting it', () => {
    const store = memoryStore()
    saveGame(store, won())
    store.set('game', { ...store.get<object>('game')!, status: 'playing' })
    expect(loadGame(store)?.status).toBe('won')
  })
})

describe('statistics', () => {
  it('counts games and keeps the best time, not of assisted games', () => {
    const store = memoryStore()
    recordStarted(store, 'easy')
    recordWon(store, addElapsed(playing(), 1000))
    recordWon(store, { ...won(), assisted: true })
    expect(loadStats(store).easy).toEqual({ started: 1, won: 1, bestMs: 2234 })
  })

  it('starts damaged fields over', () => {
    const store = memoryStore()
    store.set('stats', { easy: { started: -1, won: 3, bestMs: 'fast' }, medium: 5 })
    const stats = loadStats(store)
    expect(stats.easy).toEqual({ started: 0, won: 3, bestMs: null })
    expect(stats.medium).toEqual({ started: 0, won: 0, bestMs: null })
  })
})
