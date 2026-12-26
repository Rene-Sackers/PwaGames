import { countMines } from '../engine/grid'
import { CLOSED, FLAG } from '../types'
import type { MinesweeperState } from '../types'

/** What a cell looks like; a number is an open cell with that many mines around it. */
export type CellView = 'closed' | 'flag' | 'mine' | 'boom' | 'wrong' | number

export function computeView(state: MinesweeperState): CellView[] {
  const counts = countMines(state, state.mines)
  const mines = new Set(state.mines)
  const exploded = new Set(state.exploded)
  return state.cells.map((cell, i): CellView => {
    if (exploded.has(i)) return 'boom'
    if (state.status === 'lost') {
      if (cell === FLAG) return mines.has(i) ? 'flag' : 'wrong'
      if (mines.has(i)) return 'mine'
    }
    // A won board shows every mine as found, without changing the state.
    if (state.status === 'won' && mines.has(i)) return 'flag'
    if (cell === CLOSED) return 'closed'
    return cell === FLAG ? 'flag' : counts[i]
  })
}

const NAMES = { closed: 'closed', flag: 'flagged', mine: 'mine', boom: 'opened mine', wrong: 'wrong flag' }

export function cellLabel(row: number, col: number, view: CellView): string {
  const name = typeof view === 'number' ? (view === 0 ? 'empty' : `number ${view}`) : NAMES[view]
  return `Row ${row + 1}, column ${col + 1}, ${name}`
}

export function formatTime(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  const clock = `${String(Math.floor(seconds / 60) % 60).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
  return seconds < 3600 ? clock.replace(/^0/, '') : `${Math.floor(seconds / 3600)}:${clock}`
}
