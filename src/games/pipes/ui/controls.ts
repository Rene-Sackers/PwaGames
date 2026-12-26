import type { Layout } from '../../../app/boardLayout'
import { button, el, icon } from '../../../app/dom'
import { REDO_ICON, UNDO_ICON } from '../../../app/icons'

export interface ControlActions {
  undo(): void
  redo(): void
}

export interface ControlState {
  /** Destinations with water, of all; null before the first game. */
  reached: number | null
  destinations: number
  canUndo: boolean
  canRedo: boolean
}

export interface Controls {
  element: HTMLElement
  update(state: ControlState): void
  applyLayout(layout: Layout): void
}

export const TOOL_COUNT = 3

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false">${paths}</svg>`
const HOUSE_ICON = svg('<path d="M12 3l9 7.500V21H3V10.500z"/>')

export function createControls(actions: ControlActions): Controls {
  const count = document.createTextNode('')
  const spoken = el('span', { class: 'visually-hidden' }, 'Destinations with water: ')
  const counter = el('div', { class: 'pipes__count' }, icon(HOUSE_ICON), el('span', {}, spoken, count))
  const tool = (image: string, onSelect: () => void, label: string) =>
    button('btn pipes__tool', onSelect, icon(image), el('span', {}, label))
  const undo = tool(UNDO_ICON, actions.undo, 'Undo')
  const redo = tool(REDO_ICON, actions.redo, 'Redo')
  const element = el('div', { class: 'pipes__tools', role: 'group', 'aria-label': 'Tools' }, counter, undo, redo)

  return {
    element,
    update(state) {
      const text = state.reached === null ? '' : `${state.reached}/${state.destinations}`
      if (count.data !== text) count.data = text
      if (undo.disabled === state.canUndo) undo.disabled = !state.canUndo
      if (redo.disabled === state.canRedo) redo.disabled = !state.canRedo
    },
    applyLayout({ mode, tools, gap }) {
      const row = mode === 'below'
      const each = row ? tools.height : (tools.height - (TOOL_COUNT - 1) * gap) / TOOL_COUNT
      Object.assign(element.style, {
        left: `${tools.x}px`,
        top: `${tools.y}px`,
        width: `${tools.width}px`,
        height: `${tools.height}px`,
        gridTemplateColumns: `repeat(${row ? TOOL_COUNT : 1}, minmax(0, 1fr))`,
        gap: `${gap}px`,
        fontSize: `${Math.round(Math.min(22, Math.max(12, each * 0.26)))}px`,
      })
    },
  }
}
