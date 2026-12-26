import { describe, expect, it } from 'vitest'
import * as game from './game'
import { MAX_RECENT_SEEDS, clearGame, loadGame, loadStats, recordSolved, recordStarted, saveGame } from './persistence'
import { createPuzzle } from './puzzles'
import { memoryStore, testRng } from './testing'

const { puzzle } = createPuzzle('medium', { rng: testRng(13) })
const [a, b] = puzzle.givens.flatMap((g, i) => (g === 0 ? [i] : []))
const options = { autoRemoveNotes: true }

function playedGame() {
  let state = game.toggleNote(game.newGame(puzzle), b, puzzle.solution[a])
  state = game.setValue(state, a, puzzle.solution[a], options)
  state = game.toggleNote(state, b, 2)
  return game.addElapsed(game.undo(state), 1234)
}

describe('saved game', () => {
  it('round-trips including history', () => {
    const store = memoryStore()
    expect(loadGame(store)).toBeNull()
    saveGame(store, playedGame())
    expect(loadGame(store)).toEqual(playedGame())
    clearGame(store)
    expect(loadGame(store)).toBeNull()
  })

  it('rejects corrupt data without throwing', () => {
    const store = memoryStore()
    saveGame(store, playedGame())
    const good = store.get<Record<string, unknown>>('game')!
    const broken: unknown[] = [
      42,
      'x',
      [],
      {},
      { ...good, version: 2 },
      { ...good, difficulty: 'impossible' },
      { ...good, givens: 'abc' },
      { ...good, solution: '1'.repeat(81) },
      { ...good, values: '0'.repeat(81) },
      { ...good, notes: [1] },
      { ...good, notes: new Array(81).fill(1) },
      { ...good, elapsedMs: -1 },
      { ...good, undo: [[1, 2]] },
      { ...good, undo: [null] },
      { ...good, undo: [[a, 0, 9, 0, 0]] },
      { ...good, redo: 'no' },
    ]
    for (const data of broken) {
      store.set('game', data)
      expect(loadGame(store), JSON.stringify(data)).toBeNull()
    }
    const throwing = { ...store, get: () => JSON.parse('{') }
    expect(loadGame(throwing)).toBeNull()
  })
})

describe('statistics', () => {
  it('tracks games per difficulty', () => {
    const store = memoryStore()
    for (let i = 0; i < MAX_RECENT_SEEDS + 5; i++) recordStarted(store, 'hard', i)
    recordSolved(store, 'hard', 5000)
    recordSolved(store, 'hard', 7000)
    const { hard, easy } = loadStats(store)
    expect(hard).toMatchObject({ started: 35, solved: 2, bestMs: 5000 })
    expect(hard.recentSeeds).toHaveLength(MAX_RECENT_SEEDS)
    expect(hard.recentSeeds[hard.recentSeeds.length - 1]).toBe(34)
    expect(easy).toEqual({ started: 0, solved: 0, bestMs: null, recentSeeds: [] })
  })

  it('recovers from damaged statistics', () => {
    const store = memoryStore()
    store.set('stats', { easy: { started: 'many', recentSeeds: [1, null, -3] }, hard: 7 })
    expect(loadStats(store).easy).toEqual({ started: 0, solved: 0, bestMs: null, recentSeeds: [1] })
    expect(loadStats(store).hard.started).toBe(0)
  })
})
