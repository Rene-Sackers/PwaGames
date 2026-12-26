import type { GameDefinition } from '../core/game'
import { sudokuGame } from './sudoku'

/** Every game in the app, in menu order. */
export const games: readonly GameDefinition[] = [sudokuGame]
