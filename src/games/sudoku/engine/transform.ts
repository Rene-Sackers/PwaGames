import { CELLS, colOf, rowOf } from './grid'

function shuffled<T>(items: readonly T[], rng: () => number): T[] {
  const result = items.slice()
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

/** A permutation of the 9 lines that keeps each band (or stack) together. */
function lineOrder(rng: () => number): number[] {
  return shuffled([0, 1, 2], rng).flatMap((band) => shuffled([0, 1, 2], rng).map((line) => band * 3 + line))
}

export type GridTransform = <T extends number>(grid: readonly T[]) => T[]

/**
 * A random validity-preserving symmetry: digit relabelling, row/column swaps within a
 * band/stack, band/stack swaps and transposition. None of these changes how a puzzle is solved.
 */
export function randomTransform(rng: () => number): GridTransform {
  const digits = [0, ...shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9], rng)]
  const rows = lineOrder(rng)
  const cols = lineOrder(rng)
  const transpose = rng() < 0.5
  const source = CELLS.map((cell) => {
    const r = rows[rowOf(cell)]
    const c = cols[colOf(cell)]
    return transpose ? c * 9 + r : r * 9 + c
  })
  return <T extends number>(grid: readonly T[]) => source.map((from) => digits[grid[from]] as T)
}
