import { describe, expect, it } from 'vitest'
import type { KeyValueStore } from '../../../core/storage'
import { EAST, NORTH, SOUTH, WEST } from '../types'
import type { PipesState, Puzzle } from '../types'
import { MAX_UNDO, addElapsed, newGame, turnBlock, undo } from './game'
import { loadGame, loadStats, recordStarted, recordWon, saveGame } from './persistence'

function memoryStore(): KeyValueStore {
  const data = new Map<string, string>()
  return {
    get: <T>(key: string) => (data.has(key) ? (JSON.parse(data.get(key)!) as T) : null),
    set: (key, value) => void data.set(key, JSON.stringify(value)),
    remove: (key) => void data.delete(key),
  }
}

/** Source, straight, destination; below them an unused bend, a gap and a second destination. */
const puzzle: Puzzle = {
  cols: 3,
  rows: 2,
  tiles: [EAST, NORTH | SOUTH, WEST | SOUTH, NORTH | EAST, 0, WEST],
  source: 0,
  destinations: [5],
}
const ready = newGame('easy', puzzle)
const playing = () => addElapsed(undo(turnBlock(turnBlock(ready, 3, -1), 3, -1)), 1234)
const won = () => turnBlock(turnBlock(playing(), 1, 1), 5, 1)

function roundTrip(state: PipesState): PipesState | null {
  const store = memoryStore()
  saveGame(store, state)
  return loadGame(store)
}

describe('saved game', () => {
  it('round-trips', () => {
    const states = [ready, playing(), won()]
    expect(states.map((s) => s.status)).toEqual(['playing', 'playing', 'won'])
    for (const state of states) expect(roundTrip(state)).toEqual(state)
    expect(loadGame(memoryStore())).toBeNull()
  })

  it('rejects corrupt data without throwing', () => {
    const store = memoryStore()
    saveGame(store, playing())
    const good = store.get<Record<string, unknown>>('game')!
    const tiles = good.tiles as string
    const withTile = (i: number, c: string) => tiles.slice(0, i) + c + tiles.slice(i + 1)
    const broken: unknown[] = [
      42,
      'x',
      [],
      {},
      { ...good, version: 2 },
      { ...good, level: 'impossible' },
      { ...good, cols: 4 },
      { ...good, cols: 1e6, rows: 1e6 },
      { ...good, tiles: puzzle.tiles },
      { ...good, tiles: tiles.slice(1) },
      { ...good, tiles: withTile(1, 'f') },
      { ...good, tiles: withTile(1, 'g') },
      { ...good, tiles: withTile(5, '5') },
      { ...good, source: 6 },
      { ...good, source: 5 },
      { ...good, destinations: [] },
      { ...good, destinations: [5, 5] },
      { ...good, destinations: [6] },
      { ...good, destinations: [4] },
      { ...good, destinations: ['5'] },
      { ...good, undo: [3] },
      { ...good, undo: [3, 2] },
      { ...good, undo: [4, 1] },
      { ...good, redo: [6, 1] },
      { ...good, redo: [[3, 1]] },
      { ...good, undo: new Array(MAX_UNDO * 2 + 2).fill(1) },
      { ...good, elapsedMs: -1 },
      { ...good, elapsedMs: null },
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
  it('counts games and keeps the best time', () => {
    const store = memoryStore()
    recordStarted(store, 'easy')
    recordWon(store, addElapsed(playing(), 1000))
    recordWon(store, won())
    expect(loadStats(store).easy).toEqual({ started: 1, won: 2, bestMs: 1234 })
  })

  it('starts damaged fields over', () => {
    const store = memoryStore()
    store.set('stats', { easy: { started: -1, won: 3, bestMs: 'fast' }, medium: 5 })
    const stats = loadStats(store)
    expect(stats.easy).toEqual({ started: 0, won: 3, bestMs: null })
    expect(stats.medium).toEqual({ started: 0, won: 0, bestMs: null })
  })
})
