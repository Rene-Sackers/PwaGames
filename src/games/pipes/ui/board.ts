import type { Layout } from '../../../app/boardLayout'
import { el } from '../../../app/dom'
import type { Grid } from '../types'
import { cellSvg, pipePath } from './art'
import { screenOpenings, toScreen } from './rotation'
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

export function createBoard(grid: Grid, initial: readonly CellView[]): Board {
  const paths: Element[][] = []
  const cells = initial.map(({ kind }, cell) => {
    const node = el('div', { class: 'pipes__cell', role: 'button', tabindex: '-1', 'data-cell': String(cell), 'data-kind': kind })
    node.innerHTML = cellSvg(kind)
    paths[cell] = Array.from(node.querySelectorAll('.pipes__line, .pipes__fill'))
    return node
  })
  const element = el('div', { class: 'pipes__board', role: 'group', 'aria-label': 'Pipes' }, ...cells)

  let views = initial
  let rotated = false
  let tabStop: number | null = null
  /** The cell's place on screen; empty until the first layout. */
  let places: [row: number, col: number][] = []
  /** What each cell shows now. */
  const openings: number[] = []
  const wet: boolean[] = []

  function draw(cell: number): void {
    if (!places.length) return
    const view = views[cell]
    const shown = screenOpenings(view.openings, rotated)
    let changed = false
    if (openings[cell] !== shown) {
      openings[cell] = shown
      const d = pipePath(shown)
      for (const path of paths[cell]) path.setAttribute('d', d)
      changed = true
    }
    if (wet[cell] !== view.wet) {
      wet[cell] = view.wet
      if (view.wet) cells[cell].setAttribute('data-wet', '')
      else cells[cell].removeAttribute('data-wet')
      changed = true
    }
    const label = changed || !cells[cell].hasAttribute('aria-label')
    if (label) cells[cell].setAttribute('aria-label', cellLabel(...places[cell], { ...view, openings: shown }))
  }

  return {
    element,
    cells,
    render(next) {
      views = next
      cells.forEach((_, cell) => draw(cell))
    },
    applyLayout({ board, cell: size, cols, transposed }) {
      Object.assign(element.style, {
        left: `${board.x}px`,
        top: `${board.y}px`,
        width: `${board.width}px`,
        height: `${board.height}px`,
      })
      element.style.setProperty('--cell', `${size}px`)
      const turnedNow = transposed !== rotated
      rotated = transposed
      places = cells.map((node, cell) => {
        const at = toScreen(cell, grid, transposed)
        const place: [number, number] = [Math.floor(at / cols), at % cols]
        node.style.top = `${place[0] * size}px`
        node.style.left = `${place[1] * size}px`
        return place
      })
      // Places are part of the label, so all of them change with the screen.
      if (turnedNow) for (const node of cells) node.removeAttribute('aria-label')
      cells.forEach((_, cell) => draw(cell))
    },
    setTabStop(cell) {
      if (cell === tabStop) return
      if (tabStop !== null) cells[tabStop].tabIndex = -1
      cells[cell].tabIndex = 0
      tabStop = cell
    },
  }
}
