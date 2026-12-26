import type { Haptic } from '../../../app/haptics'
import { OPEN } from '../types'
import type { CellState, MinesweeperState } from '../types'

export const LONG_PRESS_MS = 450
/** Distances as a fraction of a cell. */
export const HOLD_SLOP = 1 / 3
const TAP_SLOP = 0.5
const STROKE_LENGTH = 0.4

export type Action = 'start' | 'open' | 'flag' | 'openAround' | null

export interface Release {
  pointerType: string
  /** Farthest the pointer got from where it went down, in cells. */
  moved: number
  /** The long press already acted. */
  held: boolean
}

export function releaseKind({ pointerType, moved, held }: Release, penStroke: boolean): 'tap' | 'stroke' | null {
  if (held) return null
  if (penStroke && pointerType === 'pen') return moved > STROKE_LENGTH ? 'stroke' : 'tap'
  return moved <= TAP_SLOP ? 'tap' : null
}

/** A long press only does something on a covered cell of a running game. */
export const canHold = (status: MinesweeperState['status'], cell: CellState): boolean =>
  status === 'playing' && cell !== OPEN

export function tapAction(
  status: MinesweeperState['status'],
  cell: CellState,
  flagMode: boolean,
  openAround: boolean,
): Action {
  if (status === 'ready') return 'start'
  if (status !== 'playing') return null
  if (cell === OPEN) return openAround ? 'openAround' : null
  return flagMode ? 'flag' : 'open'
}

/** The opposite of the mode. Opening leaves a flagged cell alone. */
export const holdAction = (flagMode: boolean): Action => (flagMode ? 'open' : 'flag')

/** A pen stroke flags in both modes; before the mines are laid it is a tap like any other. */
export const strokeAction = (status: MinesweeperState['status']): Action =>
  status === 'ready' ? 'start' : 'flag'

/** What an action that changed the game feels like. */
export function hapticFor(action: Action, status: MinesweeperState['status']): Haptic {
  if (status === 'lost') return 'failure'
  if (status === 'won') return 'success'
  return action === 'flag' ? 'firm' : 'tick'
}
