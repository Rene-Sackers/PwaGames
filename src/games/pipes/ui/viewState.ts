import { flow } from '../engine/grid'
import { EAST, NORTH, SOUTH, WEST } from '../types'
import type { Openings, PipesState } from '../types'

export type CellKind = 'pipe' | 'source' | 'destination'

/** What a cell looks like, as it lies on the board. */
export interface CellView {
  kind: CellKind
  openings: Openings
  wet: boolean
}

export function computeView(state: PipesState): CellView[] {
  const wet = flow(state)
  const destinations = new Set(state.destinations)
  return state.tiles.map((openings, cell) => ({
    kind: cell === state.source ? 'source' : destinations.has(cell) ? 'destination' : 'pipe',
    openings,
    wet: wet.has(cell),
  }))
}

const SIDE_NAMES: [Openings, string][] = [[NORTH, 'up'], [EAST, 'right'], [SOUTH, 'down'], [WEST, 'left']]

function shapeName(openings: Openings, count: number): string {
  if (count === 1) return 'dead end'
  if (count === 2) return openings === (NORTH | SOUTH) || openings === (EAST | WEST) ? 'straight' : 'bend'
  return count === 3 ? 'tee' : 'cross'
}

/** `openings`, row and column are as on screen. */
export function cellLabel(row: number, col: number, { kind, openings, wet }: CellView): string {
  const place = `Row ${row + 1}, column ${col + 1}`
  const sides = SIDE_NAMES.filter(([side]) => openings & side).map(([, name]) => name)
  if (!sides.length) return `${place}, empty`
  const name = kind === 'pipe' ? shapeName(openings, sides.length) : kind
  const last = sides.pop()!
  const list = sides.length ? `${sides.join(', ')} and ${last}` : last
  return `${place}, ${name}, ${list}, ${wet ? 'with water' : 'dry'}`
}
