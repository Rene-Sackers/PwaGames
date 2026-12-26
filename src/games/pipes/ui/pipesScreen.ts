import type { GameContext, GameModule } from '../../../core/game'
import { createBoardInput } from '../../../app/boardInput'
import { chooseGrid, computeLayout } from '../../../app/boardLayout'
import type { Area, Layout } from '../../../app/boardLayout'
import { el } from '../../../app/dom'
import { formatTime } from '../../../app/formatTime'
import { vibrate } from '../../../app/haptics'
import { NEW_GAME_ICON } from '../../../app/icons'
import { createPalmGuard } from '../../../app/palmGuard'
import { addElapsed, canRedo, canUndo, newGame, reached, redo, turnBlock, undo } from '../engine/game'
import { generatePuzzle } from '../engine/generator'
import { turned } from '../engine/grid'
import { loadGame, loadStats, recordStarted, recordWon, saveGame } from '../engine/persistence'
import { LEVELS } from '../types'
import type { PipesState, Turn } from '../types'
import { createBoard } from './board'
import type { Board } from './board'
import { createControls, TOOL_COUNT } from './controls'
import { fromScreen, toScreen } from './rotation'
import { computeView } from './viewState'
import './pipes.css'

/** A touch this soon after the pen is the writing hand. */
const PALM_MS = 500

const levelName = (state: PipesState) => LEVELS.find((l) => l.id === state.level)!.name

function mount(host: HTMLElement, context: GameContext) {
  const { settings, store } = context
  const showTimer = settings.toggle('showTimer')
  const haptics = settings.toggle('haptics')

  let alive = true
  let choosing = false
  let state = loadGame(store)
  let visibleSince = document.visibilityState === 'hidden' ? null : performance.now()
  let timer = 0
  let board: Board | null = null
  let layout: Layout | null = null
  /** The cell the keyboard is on. */
  let current = 0

  const controls = createControls({
    undo: () => apply(undo),
    redo: () => apply(redo),
  })
  const status = el('p', { class: 'visually-hidden', role: 'status' })
  // The board element is replaced with every new board size; its surface keeps the listeners.
  const surface = el('div', { class: 'pipes__surface' })
  const root = el('div', { class: 'pipes' }, surface, controls.element, status)

  const pens = new Set<number>()
  let penUpAt = -Infinity
  let penSeen = false
  const isPalm = () => pens.size > 0 || performance.now() - penUpAt < PALM_MS
  // The pen is a pen for palm rejection, also with strokes turned off.
  const palm = createPalmGuard(isPalm, true)

  const input = createBoardInput({
    element: surface,
    penStroke: false,
    longPress: settings.toggle('longPress'),
    cellAt(x, y) {
      if (!state || !board || !layout) return null
      const rect = board.element.getBoundingClientRect()
      const col = Math.floor((x - rect.left - 1) / layout.cell)
      const row = Math.floor((y - rect.top - 1) / layout.cell)
      if (col < -1 || row < -1 || col > layout.cols || row > layout.rows) return null
      // The outer lines belong to the cells next to them.
      const inside = (value: number, count: number) => Math.min(count - 1, Math.max(0, value))
      return fromScreen(inside(row, layout.rows) * layout.cols + inside(col, layout.cols), state, layout.transposed)
    },
    cellSize: () => layout?.cell ?? 1,
    canHold: (cell) => state?.status === 'playing' && turned(state.tiles[cell], -1) !== state.tiles[cell],
    isPalm,
    penSeen: () => penSeen,
    palmLifted: () => palm.palmLifted(),
    onTap: (cell) => act(cell, 1),
    onHold: (cell) => act(cell, -1),
    onStroke: () => {},
    onSecondary: (cell) => act(cell, -1),
  })

  function act(cell: number, turn: Turn): void {
    current = cell
    board?.setTabStop(cell)
    if (!state) return
    const before = reached(state)
    if (!apply((s) => turnBlock(s, cell, turn)) || !haptics) return
    vibrate(state.status === 'won' ? 'success' : reached(state) > before ? 'firm' : 'tick')
  }

  /** Returns whether the change did anything. */
  function apply(change: (current: PipesState) => PipesState): boolean {
    if (!state) return false
    countTime()
    const next = change(state)
    if (next === state) return false
    const before = state.status
    state = next
    save()
    render()
    if (next.status !== before) {
      status.textContent = next.status === 'won' ? 'You won' : ''
      schedule()
      if (next.status === 'won') {
        recordWon(store, next)
        void showWon(next)
      }
    }
    return true
  }

  function render(): void {
    const views = state && computeView(state)
    if (views) board?.render(views)
    controls.update({
      reached: state ? reached(state) : null,
      destinations: state?.destinations.length ?? 0,
      canUndo: !!state && canUndo(state),
      canRedo: !!state && canRedo(state),
    })
    renderSubtitle()
  }

  function renderSubtitle(): void {
    if (!state) return
    const parts = [levelName(state)]
    if (state.status === 'won') parts.push('Won')
    else {
      parts.push(`${reached(state)} of ${state.destinations.length}`)
      if (showTimer) parts.push(`${Math.floor(state.elapsedMs / 60000)} min`)
    }
    context.setSubtitle(parts.join(' · '))
  }

  /** Moves the visible time since the last call into the state. */
  function countTime(): void {
    if (visibleSince === null) return
    const now = performance.now()
    if (state) state = addElapsed(state, now - visibleSince)
    visibleSince = now
  }

  function save(): void {
    if (state) saveGame(store, state)
  }

  function schedule(): void {
    clearTimeout(timer)
    if (!showTimer || visibleSince === null || state?.status !== 'playing') return
    timer = window.setTimeout(
      () => {
        countTime()
        save()
        renderSubtitle()
        schedule()
      },
      60000 - (state.elapsedMs % 60000) + 50,
    )
  }

  const area = (): Area => ({
    width: host.clientWidth,
    height: host.clientHeight,
    rem: parseFloat(getComputedStyle(document.documentElement).fontSize) || 16,
  })

  let size = ''
  function relayout(): void {
    const { width, height, rem } = area()
    const key = `${width}x${height}`
    if (key === size || !width || !height) return
    size = key
    input.cancel()
    // Before the first game the tools are placed as for the smallest board.
    layout = computeLayout({ width, height, rem }, state ?? { cols: 7, rows: 9 }, TOOL_COUNT)
    root.setAttribute('data-layout', layout.mode)
    controls.applyLayout(layout)
    if (state) board?.applyLayout(layout)
  }

  /** A board element per game: the size may differ. */
  function showBoard(): void {
    if (!state) return
    board = createBoard(state, computeView(state))
    surface.replaceChildren(board.element)
    current = state.source
    size = ''
    relayout()
    board.setTabStop(current)
    render()
    schedule()
  }

  async function showWon(won: PipesState): Promise<void> {
    const best = loadStats(store)[won.level].bestMs
    const message = [
      `${levelName(won)} in ${formatTime(won.elapsedMs)}.`,
      best === null ? '' : `Best time: ${formatTime(best)}.`,
    ]
    const choice = await context.choose({
      title: 'You won',
      message: message.filter(Boolean).join(' '),
      options: [
        { id: 'new', label: 'New game', primary: true },
        { id: 'menu', label: 'Back to menu' },
      ],
      cancelLabel: 'View board',
    })
    if (!alive) return
    if (choice === 'new') void chooseNewGame()
    else if (choice === 'menu') context.exitToMenu()
  }

  async function chooseNewGame(): Promise<void> {
    if (choosing) return
    input.cancel()
    const stats = loadStats(store)
    const losing = state?.status === 'playing'
    choosing = true
    const choice = await context.choose({
      title: 'New game',
      message: losing
        ? `Your current ${levelName(state!)} game (${reached(state!)} of ${state!.destinations.length} destinations) will be lost.`
        : 'Choose a level.',
      options: LEVELS.map(({ id, name, description }) => {
        const best = stats[id].bestMs
        return { id, label: name, description: best === null ? description : `${description}. Best ${formatTime(best)}` }
      }),
      cancelLabel: state ? (losing ? 'Keep playing' : 'Cancel') : 'Back to menu',
    })
    choosing = false
    if (!alive) return
    const level = LEVELS.find((l) => l.id === choice)
    if (!level) {
      if (!state) context.exitToMenu()
      return
    }
    const grid = chooseGrid(area(), { short: level.short, long: level.long, minSide: 6, minCell: 44 })
    state = newGame(level.id, generatePuzzle(level.id, grid))
    recordStarted(store, level.id)
    if (visibleSince !== null) visibleSince = performance.now()
    status.textContent = ''
    save()
    showBoard()
  }

  function onKey(event: KeyboardEvent): void {
    if (!state || !board || !layout || event.altKey || event.defaultPrevented || document.querySelector('.overlay')) return
    const key = event.key.toLowerCase()
    if (event.ctrlKey || event.metaKey) {
      if (key !== 'z' && key !== 'y') return
      event.preventDefault()
      apply(key === 'y' || event.shiftKey ? redo : undo)
      return
    }
    const focused = board.cells.indexOf(document.activeElement as HTMLElement)
    const step = { arrowup: [-1, 0], arrowdown: [1, 0], arrowleft: [0, -1], arrowright: [0, 1] }[key]
    if (step) {
      event.preventDefault()
      // From outside the board the first arrow only brings the focus there.
      if (focused >= 0) {
        const at = toScreen(focused, state, layout.transposed)
        const row = Math.floor(at / layout.cols) + step[0]
        const col = (at % layout.cols) + step[1]
        if (row < 0 || row >= layout.rows || col < 0 || col >= layout.cols) return
        current = fromScreen(row * layout.cols + col, state, layout.transposed)
      }
      board.setTabStop(current)
      board.cells[current].focus()
    } else if (focused >= 0 && (key === 'enter' || key === ' ' || key === 'b')) {
      event.preventDefault()
      if (!event.repeat) act(focused, key === 'b' || (key === 'enter' && event.shiftKey) ? -1 : 1)
    }
  }

  /** Activation by assistive technology; pointer taps are handled by the board input. */
  function onBoardClick(event: MouseEvent): void {
    const node = (event.target as Element).closest<HTMLElement>('[data-cell]')
    if (event.detail !== 0 || !node) return
    act(Number(node.dataset.cell), 1)
  }

  // On the document, so that the header and dialogs ignore a palm too.
  const pointerListeners: [string, (event: PointerEvent) => void][] = [
    // A hovering pen counts too: the hand often lands before the pen does.
    ['pointerover', (event) => {
      if (event.pointerType === 'pen') penSeen = true
    }],
    ['pointerdown', (event) => {
      if (event.pointerType === 'pen') {
        penSeen = true
        pens.add(event.pointerId)
        input.cancelTouch()
      }
      palm.down(event.pointerId, event.pointerType)
    }],
    ['pointerup', (event) => {
      if (pens.delete(event.pointerId)) penUpAt = performance.now()
      palm.up(event.pointerId, event.pointerType)
    }],
    ['pointercancel', (event) => {
      if (pens.delete(event.pointerId)) penUpAt = performance.now()
      palm.cancel(event.pointerId)
    }],
  ]
  const onClickCapture = (event: MouseEvent) => {
    if (palm.blocksClick(event.detail)) event.stopPropagation()
  }

  function leave(): void {
    input.cancel()
    pens.clear()
    countTime()
    save()
    visibleSince = null
    clearTimeout(timer)
  }
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') leave()
    else {
      visibleSince = performance.now()
      schedule()
    }
  }

  host.append(root)
  const observer = new ResizeObserver(relayout)
  observer.observe(host)
  document.addEventListener('keydown', onKey)
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pagehide', leave)
  for (const [type, listener] of pointerListeners) document.addEventListener(type, listener as EventListener, true)
  document.addEventListener('click', onClickCapture, true)
  surface.addEventListener('click', onBoardClick)
  context.setHeaderActions([{ id: 'new-game', label: 'New game', icon: NEW_GAME_ICON, onSelect: () => void chooseNewGame() }])

  if (state) showBoard()
  else {
    relayout()
    render()
    void chooseNewGame()
  }

  return {
    unmount() {
      leave()
      alive = false
      input.destroy()
      observer.disconnect()
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', leave)
      for (const [type, listener] of pointerListeners) document.removeEventListener(type, listener as EventListener, true)
      document.removeEventListener('click', onClickCapture, true)
      root.remove()
    },
  }
}

export const pipesModule: GameModule = { mount }
