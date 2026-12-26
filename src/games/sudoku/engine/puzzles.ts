import { parseGrid } from './grid'
import { PUZZLE_BANK } from './puzzleBank'
import { solve } from './solver'
import { randomTransform } from './transform'
import type { CellValue, Difficulty, Puzzle } from '../types'

export interface CreatePuzzleOptions {
  /** Returns a number in [0, 1); defaults to Math.random. */
  rng?: () => number
  /** Recently used seed indices. Ignored if it would exclude every seed. */
  avoid?: readonly number[]
}

/** A randomised variant of a pre-graded seed, so starting a game is instant. */
export function createPuzzle(
  difficulty: Difficulty,
  options: CreatePuzzleOptions = {},
): { puzzle: Puzzle; seedIndex: number } {
  const rng = options.rng ?? Math.random
  const avoid = new Set(options.avoid)
  const seeds = PUZZLE_BANK[difficulty]
  let pool = seeds.map((_, i) => i).filter((i) => !avoid.has(i))
  if (pool.length === 0) pool = seeds.map((_, i) => i)
  const seedIndex = pool[Math.floor(rng() * pool.length)]

  const seed = parseGrid(seeds[seedIndex]) as CellValue[]
  const transform = randomTransform(rng)
  return {
    puzzle: { difficulty, givens: transform(seed), solution: transform(solve(seed)!) },
    seedIndex,
  }
}
