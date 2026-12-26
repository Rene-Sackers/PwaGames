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

/** Whether a finished stroke is part of the ink of `cell`, judged by its centre. */
export function strokeBelongsTo(stroke: Stroke, cell: CellIndex, geometry: BoardGeometry): boolean {
  const { left, top, right, bottom } = strokeBounds(stroke)
  return withinCell((left + right) / 2, (top + bottom) / 2, cell, geometry, JOIN_MARGIN)
}
