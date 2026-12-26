import { el } from '../../../app/dom'
import type { Grid } from '../types'
import { toView } from '../../../app/boardLayout'
import type { Layout } from '../../../app/boardLayout'
import { cellLabel } from './viewState'
import type { CellView } from './viewState'

export interface Board {
  element: HTMLElement
  /** By board index. */
  cells: readonly HTMLElement[]
  render(views: readonly CellView[]): void
  applyLayout(layout: Layout): void
  /** Makes `cell` the one reachable with Tab. */
  setTabStop(cell: number): void
}

const svg = (body: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${body}</svg>`)}")`

const FLAG_SHAPE = '<path stroke="#000" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="M6 22V3.500M6 4h13l-3.500 4.500L19 13H6z"/>'
/** Shapes are used as masks, so that they take the theme's colours. They differ by outline alone. */
export const ICONS = {
  flag: svg(FLAG_SHAPE),
  mine: svg('<circle cx="12" cy="12" r="7"/><path stroke="#000" stroke-width="3" stroke-linecap="round" d="M12 2v20M2 12h20M5.200 5.200l13.600 13.600M18.800 5.200L5.200 18.800"/>'),
  boom: svg('<path fill-rule="evenodd" d="M12 0l2.6 6.3L21 3l-3.3 6.4L24 12l-6.3 2.6L21 21l-6.4-3.3L12 24l-2.6-6.3L3 21l3.3-6.4L0 12l6.3-2.6L3 3l6.4 3.3zM12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7z"/>'),
  wrong: svg(`<g transform="translate(12 12) scale(.6) translate(-12 -12)">${FLAG_SHAPE}</g><path stroke="#000" stroke-width="2.6" stroke-linecap="round" d="M2 2l20 20M22 2L2 22"/>`),
}

export function createBoard(grid: Grid): Board {
  const texts: Text[] = []
  const cells = Array.from({ length: grid.cols * grid.rows }, (_, cell) => {
    texts[cell] = document.createTextNode('')
    return el('div', { class: 'minesweeper__cell', role: 'button', tabindex: '-1', 'data-cell': String(cell), 'data-state': 'closed' }, texts[cell])
  })
  const element = el('div', { class: 'minesweeper__board', role: 'group', 'aria-label': 'Minefield' }, ...cells)
  for (const [name, url] of Object.entries(ICONS)) element.style.setProperty(`--icon-${name}`, url)

  const shown: CellView[] = cells.map(() => 'closed')
  let tabStop: number | null = null
  /** The cell's place on screen. */
  let places: [row: number, col: number][] = []

  const label = (cell: number) => cells[cell].setAttribute('aria-label', cellLabel(...places[cell], shown[cell]))

  return {
    element,
    cells,
    render(views) {
      views.forEach((view, cell) => {
        if (shown[cell] === view) return
        shown[cell] = view
        const open = typeof view === 'number'
        cells[cell].setAttribute('data-state', open ? 'open' : view)
        if (open && view) cells[cell].setAttribute('data-n', String(view))
        else cells[cell].removeAttribute('data-n')
        const text = open && view ? String(view) : ''
        if (texts[cell].data !== text) texts[cell].data = text
        if (places.length) label(cell)
      })
    },
    applyLayout({ board, cell: size, cols, transposed }) {
      Object.assign(element.style, {
        left: `${board.x}px`,
        top: `${board.y}px`,
        width: `${board.width}px`,
        height: `${board.height}px`,
      })
      element.style.setProperty('--cell', `${size}px`)
      places = cells.map((node, cell) => {
        const at = toView(cell, grid, transposed)
        const place: [number, number] = [Math.floor(at / cols), at % cols]
        node.style.top = `${place[0] * size}px`
        node.style.left = `${place[1] * size}px`
        return place
      })
      cells.forEach((_, cell) => label(cell))
    },
    setTabStop(cell) {
      if (cell === tabStop) return
      if (tabStop !== null) cells[tabStop].tabIndex = -1
      cells[cell].tabIndex = 0
      tabStop = cell
    },
  }
}
