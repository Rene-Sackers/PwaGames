import type { GameDefinition } from '../../core/game'
import { progress } from './engine/game'
import { loadGame } from './engine/persistence'
import { MINESWEEPER_SETTINGS } from './settings'
import { LEVELS } from './types'

export const minesweeperGame: GameDefinition = {
  id: 'minesweeper',
  name: 'Minesweeper',
  description: 'Find every mine. Never a guess needed.',
  icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" focusable="false"><circle cx="12" cy="12" r="6" fill="currentColor"/><path d="M12 2v20M2 12h20M5 5l14 14M19 5L5 19"/></svg>',
  settings: MINESWEEPER_SETTINGS,
  savedGameSummary(store) {
    const state = loadGame(store)
    if (!state || state.status === 'won' || state.status === 'lost') return null
    const { name } = LEVELS.find((l) => l.id === state.level)!
    return state.status === 'ready' ? name : `${name}, ${Math.floor(progress(state) * 100)}% opened`
  },
  load: () => import('./ui/minesweeperScreen').then((m) => m.minesweeperModule),
}
