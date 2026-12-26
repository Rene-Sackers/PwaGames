import type { Haptic } from '../../../app/haptics'
import { OPEN } from '../types'
import type { CellState, MinesweeperState } from '../types'

export type Action = 'start' | 'open' | 'flag' | 'openAround' | null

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
