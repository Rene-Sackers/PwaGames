import { button, el, icon } from '../../../app/dom'
import { ICONS } from './board'
import type { Layout } from '../../../app/boardLayout'

export interface ControlActions {
  mode(): void
  undo(): void
  redo(): void
}

export interface ControlState {
  minesLeft: number | null
  flagMode: boolean
  canUndo: boolean
  canRedo: boolean
}

export interface Controls {
  element: HTMLElement
  update(state: ControlState): void
  applyLayout(layout: Layout): void
}

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false">${paths}</svg>`
const OPEN_ICON = svg('<path d="M14 3l7 7M17.500 6.500L10 14M8 10l6 6-3 4c-3 2-8 0-8-5z"/>')
const FLAG_ICON = svg('<path d="M7 21V4l12 5-12 5M4 21h8"/>')
const UNDO_ICON = svg('<path d="M9 5L4 10l5 5M4 10h10a6 6 0 010 12h-2" transform="translate(0 -2)"/>')
const REDO_ICON = svg('<path d="M15 5l5 5-5 5M20 10H10a6 6 0 000 12h2" transform="translate(0 -2)"/>')

export function createControls(actions: ControlActions): Controls {
  const count = document.createTextNode('')
  const mineIcon = el('span', { class: 'minesweeper__mine-icon', 'aria-hidden': 'true' })
  mineIcon.style.setProperty('--icon-mine', ICONS.mine)
  const spoken = el('span', { class: 'visually-hidden' }, 'Mines left: ')
  const counter = el('div', { class: 'minesweeper__count' }, mineIcon, el('span', {}, spoken, count))

  const tool = (svgMarkup: string, onSelect: () => void, label: string | Text) => {
    const image = icon(svgMarkup)
    const node = button('btn minesweeper__tool', onSelect, image, el('span', {}, label))
    return { node, image }
  }
  const modeLabel = document.createTextNode('Open')
  const mode = tool(OPEN_ICON, actions.mode, modeLabel)
  mode.node.setAttribute('aria-pressed', 'false')
  mode.node.setAttribute('aria-label', 'Flag mode')
  const undo = tool(UNDO_ICON, actions.undo, 'Undo').node
  const redo = tool(REDO_ICON, actions.redo, 'Redo').node
  const element = el('div', { class: 'minesweeper__tools', role: 'group', 'aria-label': 'Tools' }, counter, mode.node, undo, redo)

  return {
    element,
    update(state) {
      const left = state.minesLeft === null ? '' : String(state.minesLeft)
      if (count.data !== left) count.data = left
      if (mode.node.getAttribute('aria-pressed') !== String(state.flagMode)) {
        mode.node.setAttribute('aria-pressed', String(state.flagMode))
        mode.image.innerHTML = state.flagMode ? FLAG_ICON : OPEN_ICON
        modeLabel.data = state.flagMode ? 'Flag' : 'Open'
      }
      if (undo.disabled === state.canUndo) undo.disabled = !state.canUndo
      if (redo.disabled === state.canRedo) redo.disabled = !state.canRedo
    },
    applyLayout({ mode: placement, tools, gap }) {
      const row = placement === 'below'
      const each = row ? tools.height : (tools.height - 3 * gap) / 4
      Object.assign(element.style, {
        left: `${tools.x}px`,
        top: `${tools.y}px`,
        width: `${tools.width}px`,
        height: `${tools.height}px`,
        gridTemplateColumns: `repeat(${row ? 4 : 1}, minmax(0, 1fr))`,
        gap: `${gap}px`,
        fontSize: `${Math.round(Math.min(22, Math.max(12, each * 0.26)))}px`,
      })
    },
  }
}
