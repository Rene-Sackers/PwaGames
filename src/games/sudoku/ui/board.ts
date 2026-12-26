import { el } from '../../../app/dom'
import { CELLS, colOf, rowOf } from '../engine/grid'
import { DIGITS, NOTE_SLOTS } from '../types'
import type { CellIndex } from '../types'
import type { Layout } from './layout'
import { cellLabel } from './viewState'
import type { CellView } from './viewState'

export interface Board {
  element: HTMLElement
  canvas: HTMLCanvasElement
  cells: readonly HTMLElement[]
  render(views: readonly CellView[]): void
  /** Makes `cell` the one reachable with Tab. */
  setTabStop(cell: CellIndex): void
  applyLayout(layout: Layout, thin: number, thick: number): void
}

const EMPTY: CellView = { value: 0, given: false, notes: 0, sameNotes: 0, highlight: '', error: false }

function flag(node: Element, name: string, on: boolean): void {
  if (on) node.setAttribute(name, '')
  else node.removeAttribute(name)
}

export function createBoard(): Board {
  const values: Text[] = []
  const notes: HTMLElement[][] = []
  const cells = CELLS.map((cell) => {
    const value = document.createTextNode('')
    const slots = DIGITS.map((digit) => {
      const slot = NOTE_SLOTS[digit]
      return el('span', { class: `sudoku__note sudoku__note--${slot}` }, String(digit))
    })
    values[cell] = value
    notes[cell] = slots
    return el(
      'div',
      { class: 'sudoku__cell', role: 'gridcell', tabindex: '-1', 'data-cell': String(cell), 'aria-label': cellLabel(cell, EMPTY) },
      el('span', { class: 'sudoku__value', 'aria-hidden': 'true' }, value),
      el('span', { class: 'sudoku__notes', 'aria-hidden': 'true' }, ...slots),
    )
  })
  const rows = Array.from({ length: 9 }, (_, row) =>
    el('div', { role: 'row' }, ...cells.slice(row * 9, row * 9 + 9)),
  )
  const lines = Array.from({ length: 20 }, () => el('div', { class: 'sudoku__line', 'aria-hidden': 'true' }))
  const canvas = el('canvas', { class: 'sudoku__ink', 'aria-hidden': 'true' })
  const element = el('div', { class: 'sudoku__board', role: 'grid', 'aria-label': 'Sudoku board' }, ...lines, ...rows, canvas)

  const shown: CellView[] = CELLS.map(() => EMPTY)
  let tabStop: CellIndex | null = null

  return {
    element,
    canvas,
    cells,
    render(views) {
      views.forEach((view, cell) => {
        const before = shown[cell]
        const node = cells[cell]
        if (before.value !== view.value) values[cell].data = view.value ? String(view.value) : ''
        if (before.given !== view.given) flag(node, 'data-given', view.given)
        if (before.error !== view.error) flag(node, 'data-error', view.error)
        if (before.highlight !== view.highlight) {
          if (view.highlight) node.setAttribute('data-state', view.highlight)
          else node.removeAttribute('data-state')
          if (view.highlight === 'selected') node.setAttribute('aria-selected', 'true')
          else if (before.highlight === 'selected') node.removeAttribute('aria-selected')
        }
        if (before.notes !== view.notes || before.sameNotes !== view.sameNotes) {
          for (const digit of DIGITS) {
            const bit = 1 << digit
            const slot = notes[cell][digit - 1]
            if ((before.notes ^ view.notes) & bit) flag(slot, 'data-on', !!(view.notes & bit))
            if ((before.sameNotes ^ view.sameNotes) & bit) flag(slot, 'data-same', !!(view.sameNotes & bit))
          }
        }
        if (
          before.value !== view.value ||
          before.notes !== view.notes ||
          before.given !== view.given ||
          before.error !== view.error
        ) {
          node.setAttribute('aria-label', cellLabel(cell, view))
        }
        shown[cell] = view
      })
    },
    setTabStop(cell) {
      if (cell === tabStop) return
      if (tabStop !== null) cells[tabStop].tabIndex = -1
      cells[cell].tabIndex = 0
      tabStop = cell
    },
    applyLayout({ board, cell, offsets }, thin, thick) {
      Object.assign(element.style, {
        left: `${board.x}px`,
        top: `${board.y}px`,
        width: `${board.width}px`,
        height: `${board.height}px`,
      })
      element.style.setProperty('--cell', `${cell}px`)
      cells.forEach((node, i) => {
        node.style.left = `${offsets[colOf(i)]}px`
        node.style.top = `${offsets[rowOf(i)]}px`
      })
      // Thin lines first, so that the box lines are drawn over their ends.
      const positions = [
        ...[1, 2, 4, 5, 7, 8].map((i) => ({ at: offsets[i] - thin, size: thin, strong: false })),
        ...[0, 3, 6, 9].map((i) => ({ at: i === 9 ? board.width - thick : offsets[i] - thick, size: thick, strong: true })),
      ]
      positions.forEach(({ at, size, strong }, i) => {
        for (const [line, vertical] of [[lines[i * 2], true], [lines[i * 2 + 1], false]] as const) {
          line.classList.toggle('sudoku__line--strong', strong)
          Object.assign(line.style, {
            left: `${vertical ? at : 0}px`,
            top: `${vertical ? 0 : at}px`,
            width: `${vertical ? size : board.width}px`,
            height: `${vertical ? board.height : size}px`,
          })
        }
      })
    },
  }
}
