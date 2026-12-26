/** The drawing of a cell, in a 100 x 100 box. Colours and stroke widths are in pipes.css. */
import { EAST, NORTH, SOUTH, WEST } from '../types'
import type { Openings } from '../types'
import type { CellKind } from './viewState'

/** Middle of each edge, clockwise from the top. */
const EDGES: [Openings, string][] = [[NORTH, '50 0'], [EAST, '100 50'], [SOUTH, '50 100'], [WEST, '0 50']]

/**
 * The centre line of the pipe. Pipes reach the cell edge, where the round cap is clipped, so that
 * neighbours join without a seam. A dead end keeps its round cap in the middle.
 */
export function pipePath(openings: Openings): string {
  if (openings === (NORTH | SOUTH)) return 'M50 0V100'
  if (openings === (EAST | WEST)) return 'M0 50H100'
  for (let i = 0; i < 4; i++) {
    const [a, from] = EDGES[i]
    const [b, to] = EDGES[(i + 1) % 4]
    // A bend is a quarter circle around the corner between its two sides.
    if (openings === (a | b)) return `M${from}A50 50 0 0 0 ${to}`
  }
  return EDGES.filter(([side]) => openings & side).map(([, edge]) => `M50 50L${edge}`).join('')
}

/** A tank with a drop for the source, a house for a destination. */
export const SYMBOLS: Record<CellKind, string> = {
  pipe: '',
  source:
    '<circle class="pipes__tank" cx="50" cy="50" r="34"/>' +
    '<path class="pipes__drop" d="M50 26C50 26 34 46 34 56a16 16 0 0032 0C66 46 50 26 50 26z"/>',
  destination:
    '<path class="pipes__house" d="M50 17L80 41V81H20V41z"/>' +
    '<path class="pipes__drop" d="M50 39C50 39 38 54 38 62a12 12 0 0024 0C62 54 50 39 50 39z"/>',
}

export const cellSvg = (kind: CellKind) =>
  `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><path class="pipes__edge" d="M100 0V100H0"/><path class="pipes__line"/><path class="pipes__fill"/>${SYMBOLS[kind]}</svg>`
