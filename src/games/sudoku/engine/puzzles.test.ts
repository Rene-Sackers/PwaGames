import { describe, expect, it } from 'vitest'
import { grade } from './grader'
import { UNITS, formatGrid, parseGrid } from './grid'
import { PUZZLE_BANK } from './puzzleBank'
import { createPuzzle } from './puzzles'
import { countSolutions, solve } from './solver'
import { testRng } from './testing'
import { randomTransform } from './transform'
import { DIFFICULTIES } from '../types'

describe.each(DIFFICULTIES.map((d) => d.id))('%s puzzles', (difficulty) => {
  const seeds = PUZZLE_BANK[difficulty]

  it('have a unique solution and the declared grade', () => {
    expect(seeds.length).toBeGreaterThanOrEqual(difficulty === 'expert' ? 60 : 150)
    expect(new Set(seeds).size).toBe(seeds.length)
    for (const seed of seeds) {
      const grid = parseGrid(seed)
      expect(countSolutions(grid)).toBe(1)
      expect(grade(grid).difficulty).toBe(difficulty)
    }
  })

  it('keep validity, uniqueness and grade when randomised', () => {
    const rng = testRng(7)
    for (let n = 0; n < 25; n++) {
      const { puzzle, seedIndex } = createPuzzle(difficulty, { rng })
      expect(puzzle.difficulty).toBe(difficulty)
      for (const unit of UNITS) expect(new Set(unit.map((c) => puzzle.solution[c])).size).toBe(9)
      expect(puzzle.givens.every((g, i) => g === 0 || g === puzzle.solution[i])).toBe(true)
      expect(countSolutions(puzzle.givens)).toBe(1)
      expect(grade(puzzle.givens).difficulty).toBe(difficulty)
      const givens = (g: string) => g.replace(/[.0]/g, '').length
      expect(givens(formatGrid(puzzle.givens))).toBe(givens(seeds[seedIndex]))
    }
  })
})

describe('createPuzzle', () => {
  it('avoids recently used seeds', () => {
    const all = PUZZLE_BANK.easy.map((_, i) => i)
    const rng = testRng(3)
    expect(createPuzzle('easy', { rng, avoid: all.filter((i) => i !== 42) }).seedIndex).toBe(42)
    expect(all).toContain(createPuzzle('easy', { rng, avoid: all }).seedIndex)
  })
})

describe('grader', () => {
  it('does not solve what needs guessing', () => {
    expect(grade(new Array<number>(81).fill(0))).toMatchObject({ solved: false, difficulty: null })
    expect(grade(parseGrid('55'.padEnd(81, '.'))).solved).toBe(false)
  })

  it('keeps solutions while eliminating candidates', () => {
    for (const seed of PUZZLE_BANK.expert.slice(0, 20)) {
      expect(solve(parseGrid(seed))).not.toBeNull()
      expect(grade(parseGrid(seed)).solved).toBe(true)
    }
  })
})

describe('transform', () => {
  it('preserves solution counts of ambiguous grids', () => {
    const seed = parseGrid(PUZZLE_BANK.hard[0])
    seed[seed.findIndex(Boolean)] = 0
    const moved = randomTransform(testRng(5))(seed)
    expect(countSolutions(moved, 50)).toBe(countSolutions(seed, 50))
  })
})
