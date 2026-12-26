import type { GameDefinition } from '../../core/game'
import { SUDOKU_SETTINGS } from './settings'

export const sudokuGame: GameDefinition = {
  id: 'sudoku',
  name: 'Sudoku',
  description: 'Fill the grid. Write with a pen or tap.',
  icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" focusable="false"><rect x="2" y="2" width="20" height="20" rx="1.5" stroke-width="2"/><path d="M8.67 2v20M15.33 2v20M2 8.67h20M2 15.33h20" stroke-width="1.25"/><path d="M3.9 3.9h2.9v2.9H3.9zM10.55 10.55h2.9v2.9h-2.9zM17.2 10.55h2.9v2.9h-2.9zM10.55 17.2h2.9v2.9h-2.9z" fill="currentColor" stroke="none"/></svg>',
  settings: SUDOKU_SETTINGS,
  savedGameSummary: () => null,
  load: () => import('./ui/sudokuScreen').then((m) => m.sudokuModule),
}
