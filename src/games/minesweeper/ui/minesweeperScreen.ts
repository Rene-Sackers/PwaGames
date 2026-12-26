import type { GameModule } from '../../../core/game'

// Placeholder, so that the game can be registered before its screen exists.
export const minesweeperModule: GameModule = { mount: () => ({ unmount() {} }) }
