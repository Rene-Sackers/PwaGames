import type { GameDefinition } from '../core/game'
import { minesweeperGame } from './minesweeper'
import { pipesGame } from './pipes'
import { sudokuGame } from './sudoku'

/** Every game in the app, in menu order. */
export const games: readonly GameDefinition[] = [sudokuGame, minesweeperGame, pipesGame]
