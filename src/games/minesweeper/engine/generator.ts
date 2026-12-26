import type { CellIndex, Grid } from '../types'
import { neighbours } from './grid'

export interface GenerateOptions {
  /** Returns a number in [0, 1); defaults to Math.random. */
  rng?: () => number
}

/** Mines (sorted) for a board that can be solved from `start` without guessing. */
export function generateMines(
  grid: Grid & { mineCount: number },
  start: CellIndex,
  options: GenerateOptions = {},
): CellIndex[] {
  // Placeholder: plain random, still to be replaced by the no-guess generator.
  const rng = options.rng ?? Math.random
  const free = new Set([start, ...neighbours(start, grid)])
  const pool = Array.from({ length: grid.cols * grid.rows }, (_, i) => i).filter((i) => !free.has(i))
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, grid.mineCount).sort((a, b) => a - b)
}
