import type { GameModule } from '../../../core/game'

/** Placeholder until the Sudoku UI lands. */
export const sudokuModule: GameModule = {
  mount(host) {
    const text = document.createElement('p')
    text.style.cssText = 'text-align:center;padding:2rem 1rem'
    text.textContent = 'Sudoku is coming soon.'
    host.append(text)
    return { unmount: () => text.remove() }
  },
}
