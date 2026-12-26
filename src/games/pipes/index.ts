import type { GameDefinition } from '../../core/game'
import { reached } from './engine/game'
import { loadGame } from './engine/persistence'
import { PIPES_SETTINGS } from './settings'
import { LEVELS } from './types'

export const pipesGame: GameDefinition = {
  id: 'pipes',
  name: 'Pipes',
  description: 'Turn the blocks until every destination has water.',
  icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" focusable="false"><path d="M2 5h2v8H2zM4 6h9a5 5 0 015 5v7h-6v-6H4M11 18h8v3h-8z"/></svg>',
  settings: PIPES_SETTINGS,
  savedGameSummary(store) {
    const state = loadGame(store)
    if (!state || state.status === 'won') return null
    const { name } = LEVELS.find((l) => l.id === state.level)!
    return `${name}, ${reached(state)} of ${state.destinations.length} destinations`
  },
  load: () => import('./ui/pipesScreen').then((m) => m.pipesModule),
}
