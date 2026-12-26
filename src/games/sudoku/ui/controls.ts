import { button, el, icon } from '../../../app/dom'
import { DIGITS } from '../types'
import type { Digit } from '../types'
import type { Layout } from './layout'

export interface ControlActions {
  digit(digit: Digit): void
  notes(): void
  clear(): void
  undo(): void
  redo(): void
}

export interface ControlState {
  counts: Record<Digit, number>
  showRemaining: boolean
  notesMode: boolean
  canUndo: boolean
  canRedo: boolean
}

export interface Controls {
  numbers: HTMLElement
  tools: HTMLElement
  update(state: ControlState): void
  applyLayout(layout: Layout): void
}

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false">${paths}</svg>`
const NOTES_ICON = svg('<path d="M4 20l1-5L16 4l4 4L9 19zM14 6l4 4"/>')
const CLEAR_ICON = svg('<path d="M9 5h12v14H9l-6-7zM12 9l6 6M18 9l-6 6"/>')
const UNDO_ICON = svg('<path d="M9 5L4 10l5 5M4 10h10a6 6 0 010 12h-2" transform="translate(0 -2)"/>')
const REDO_ICON = svg('<path d="M15 5l5 5-5 5M20 10H10a6 6 0 000 12h2" transform="translate(0 -2)"/>')

function place(node: HTMLElement, box: Layout['numbers'], gap: number): void {
  Object.assign(node.style, {
    left: `${box.x}px`,
    top: `${box.y}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    gridTemplateColumns: `repeat(${box.columns}, minmax(0, 1fr))`,
    gap: `${box.columns === 9 ? Math.min(gap, Math.floor(box.width / 90)) : gap}px`,
  })
}

export function createControls(actions: ControlActions): Controls {
  const counts: Text[] = []
  const digits = DIGITS.map((digit) => {
    const count = document.createTextNode('')
    counts.push(count)
    return button(
      'btn sudoku__digit',
      () => actions.digit(digit),
      el('span', { class: 'sudoku__digit-label' }, String(digit)),
      el('span', { class: 'sudoku__count' }, count),
    )
  })
  const tool = (name: string, svgMarkup: string, onSelect: () => void, label: string | Text = name) =>
    button('btn sudoku__tool', onSelect, icon(svgMarkup), el('span', { class: 'sudoku__tool-label' }, label))
  const notesLabel = document.createTextNode('Notes off')
  const notes = tool('Notes', NOTES_ICON, actions.notes, notesLabel)
  notes.setAttribute('aria-pressed', 'false')
  notes.setAttribute('aria-label', 'Notes')
  const undo = tool('Undo', UNDO_ICON, actions.undo)
  const redo = tool('Redo', REDO_ICON, actions.redo)
  const numbers = el('div', { class: 'sudoku__numbers', role: 'group', 'aria-label': 'Numbers' }, ...digits)
  const tools = el(
    'div',
    { class: 'sudoku__tools', role: 'group', 'aria-label': 'Tools' },
    notes,
    tool('Clear', CLEAR_ICON, actions.clear),
    undo,
    redo,
  )

  let shownCounts: string[] = []
  let shownDone: boolean[] = []

  return {
    numbers,
    tools,
    update(state) {
      DIGITS.forEach((digit, i) => {
        const left = state.counts[digit]
        const text = state.showRemaining ? String(left) : ''
        const done = left === 0
        if (shownCounts[i] === text && shownDone[i] === done) return
        counts[i].data = text
        if (done) digits[i].setAttribute('data-done', '')
        else digits[i].removeAttribute('data-done')
        digits[i].setAttribute('aria-label', done ? `${digit}, all placed` : state.showRemaining ? `${digit}, ${left} left` : String(digit))
        shownCounts[i] = text
        shownDone[i] = done
      })
      const pressed = String(state.notesMode)
      if (notes.getAttribute('aria-pressed') !== pressed) {
        notes.setAttribute('aria-pressed', pressed)
        notesLabel.data = state.notesMode ? 'Notes on' : 'Notes off'
      }
      if (undo.disabled === state.canUndo) undo.disabled = !state.canUndo
      if (redo.disabled === state.canRedo) redo.disabled = !state.canRedo
    },
    applyLayout(layout) {
      place(numbers, layout.numbers, layout.gap)
      place(tools, layout.tools, layout.gap)
      const { width, height, columns } = layout.numbers
      const w = width / columns
      const h = height / (9 / columns)
      const rows = 4 / layout.tools.columns
      tools.style.fontSize = `${Math.round(Math.min(22, Math.max(12, (layout.tools.height / rows) * 0.26)))}px`
      numbers.style.fontSize = `${Math.round(Math.min(w * 0.7, h * 0.48))}px`
    },
  }
}
