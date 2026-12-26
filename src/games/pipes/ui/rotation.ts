/**
 * A board that does not fit the screen is shown turned a quarter clockwise. Not transposed as
 * elsewhere: a mirrored board would make a clockwise turn look counter-clockwise.
 */
import { turned } from '../engine/grid'
import type { CellIndex, Grid, Openings } from '../types'

/** Board cell to its place on screen: (row, col) goes to (col, rows - 1 - row). */
export const toScreen = (cell: CellIndex, { cols, rows }: Grid, rotated: boolean): number =>
  rotated ? (cell % cols) * rows + (rows - 1 - Math.floor(cell / cols)) : cell

export const fromScreen = (index: number, { cols, rows }: Grid, rotated: boolean): CellIndex =>
  rotated ? (rows - 1 - (index % rows)) * cols + Math.floor(index / rows) : index

export const screenOpenings = (openings: Openings, rotated: boolean): Openings =>
  rotated ? turned(openings, 1) : openings
