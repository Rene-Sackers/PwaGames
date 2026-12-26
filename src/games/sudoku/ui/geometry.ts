import type { Stroke } from '../../../handwriting/types'
import type { CellIndex } from '../types'
import { colOf, rowOf } from '../engine/grid'

/** Cell positions within the board in CSS px; the same along both axes. */
export interface BoardGeometry {
  offsets: readonly number[]
  cell: number
}

/** How far outside its cell (fraction of a cell) a stroke's centre may lie and still belong to it. */
export const JOIN_MARGIN = 0.25
/** A stroke starting this far outside cannot belong to the cell, whatever follows. */
export const FAR_MARGIN = 0.75
/** How far apart (fraction of a cell) a stroke outside the cell may be from the ink and still join it. */
const TOUCH_MARGIN = 0.08

function trackAt(position: number, { offsets, cell }: BoardGeometry): number {
  let track = 0
  while (track < 8 && position >= (offsets[track] + cell + offsets[track + 1]) / 2) track++
  return track
}

export const cellAt = (x: number, y: number, geometry: BoardGeometry): CellIndex =>
  trackAt(y, geometry) * 9 + trackAt(x, geometry)

export function withinCell(x: number, y: number, cell: CellIndex, geometry: BoardGeometry, margin: number): boolean {
  const left = geometry.offsets[colOf(cell)]
  const top = geometry.offsets[rowOf(cell)]
  const extra = margin * geometry.cell
  return x >= left - extra && x <= left + geometry.cell + extra && y >= top - extra && y <= top + geometry.cell + extra
}

export function strokeBounds(stroke: Stroke): { left: number; top: number; right: number; bottom: number } {
  const bounds = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity }
  for (const { x, y } of stroke) {
    bounds.left = Math.min(bounds.left, x)
    bounds.top = Math.min(bounds.top, y)
    bounds.right = Math.max(bounds.right, x)
    bounds.bottom = Math.max(bounds.bottom, y)
  }
  return bounds
}

/**
 * Whether a finished stroke is part of the `ink` written for `cell`: its centre lies in the cell, or just
 * outside while it touches that ink, so that a detached digit in the neighbour is not swallowed.
 */
export function strokeBelongsTo(
  stroke: Stroke,
  cell: CellIndex,
  geometry: BoardGeometry,
  ink: readonly Stroke[],
): boolean {
  const a = strokeBounds(stroke)
  const x = (a.left + a.right) / 2
  const y = (a.top + a.bottom) / 2
  if (withinCell(x, y, cell, geometry, 0)) return true
  if (!withinCell(x, y, cell, geometry, JOIN_MARGIN)) return false
  const b = strokeBounds(ink.flat())
  const gap = TOUCH_MARGIN * geometry.cell
  return a.left <= b.right + gap && b.left <= a.right + gap && a.top <= b.bottom + gap && b.top <= a.bottom + gap
}
