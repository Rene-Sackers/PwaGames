import { EAST, NORTH, SOUTH, WEST } from '../types'
import type { CellIndex, Grid, Openings, Puzzle, Turn } from '../types'

export const SIDES: readonly Openings[] = [NORTH, EAST, SOUTH, WEST]

export const turned = (openings: Openings, turn: Turn): Openings =>
  turn === 1 ? ((openings << 1) | (openings >> 3)) & 15 : ((openings >> 1) | (openings << 3)) & 15

export const opposite = (side: Openings): Openings => turned(turned(side, 1), 1)

/** The cell next to `cell` on that side, or null at the edge of the board. */
export function neighbour(cell: CellIndex, side: Openings, { cols, rows }: Grid): CellIndex | null {
  if (side === NORTH) return cell >= cols ? cell - cols : null
  if (side === SOUTH) return cell < cols * (rows - 1) ? cell + cols : null
  if (side === WEST) return cell % cols > 0 ? cell - 1 : null
  return cell % cols < cols - 1 ? cell + 1 : null
}

/** The cells the water reaches, the source included. It passes where two pipes open to each other. */
export function flow(puzzle: Puzzle): Set<CellIndex> {
  const wet = new Set([puzzle.source])
  // A Set also visits what is added while iterating.
  for (const cell of wet) {
    for (const side of SIDES) {
      if (!(puzzle.tiles[cell] & side)) continue
      const next = neighbour(cell, side, puzzle)
      if (next !== null && puzzle.tiles[next] & opposite(side)) wet.add(next)
    }
  }
  return wet
}

export function isSolved(puzzle: Puzzle): boolean {
  const wet = flow(puzzle)
  return puzzle.destinations.every((cell) => wet.has(cell))
}
