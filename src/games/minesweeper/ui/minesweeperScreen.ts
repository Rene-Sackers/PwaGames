import type { GameContext, GameModule } from '../../../core/game'
import { el } from '../../../app/dom'
import { formatTime } from '../../../app/formatTime'
import { vibrate } from '../../../app/haptics'
import { createPalmGuard } from '../../../app/palmGuard'
import {
  addElapsed, canRedo, canUndo, minesLeft, newGame, openAround, openCell, progress, redo, retry, startGame,
  toggleFlag, undo,
} from '../engine/game'
import { generateMines } from '../engine/generator'
import { loadGame, loadStats, recordStarted, recordWon, saveGame } from '../engine/persistence'
import { LEVELS } from '../types'
import type { MinesweeperState } from '../types'
import { createBoard } from './board'
import type { Board } from './board'
import { createBoardInput } from '../../../app/boardInput'
import { createControls } from './controls'
import { canHold, hapticFor, holdAction, strokeAction, tapAction } from './gestures'
import type { Action } from './gestures'
import { chooseGrid, computeLayout, fromView, toView } from '../../../app/boardLayout'
import type { Area, Layout } from '../../../app/boardLayout'
import { computeView } from './viewState'
import './minesweeper.css'

const UI_KEY = 'ui'
/** A touch this soon after the pen is the writing hand. */
const PALM_MS = 500
/** Time to look at the board after hitting a mine, before the dialog covers it. */
const LOST_DELAY_MS = 3000
const NEW_GAME_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" focusable="false"><path d="M12 5v14M5 12h14"/></svg>'

const levelName = (state: MinesweeperState) => LEVELS.find((l) => l.id === state.level)!.name

function mount(host: HTMLElement, context: GameContext) {
  const { settings, store } = context
  const penStroke = settings.toggle('penStroke')
  const openAroundOn = settings.toggle('openAround')
  const showTimer = settings.toggle('showTimer')
  const haptics = settings.toggle('haptics')

  let alive = true
  let choosing = false
  let state = loadGame(store)
  let flagMode = store.get<{ flagMode?: boolean }>(UI_KEY)?.flagMode === true
  let visibleSince = document.visibilityState === 'hidden' ? null : performance.now()
  let timer = 0
  let lostTimer = 0
  let board: Board | null = null
  let layout: Layout | null = null
  /** The cell the keyboard is on. */
  let current = 0

  const controls = createControls({
    mode: toggleMode,
    undo: () => apply(undo),
    redo: () => apply(redo),
  })
  const status = el('p', { class: 'visually-hidden', role: 'status' })
  // The board element is replaced with every new board size; its surface keeps the listeners.
  const surface = el('div', { class: 'minesweeper__surface' })
  const root = el('div', { class: 'minesweeper' }, surface, controls.element, status)

  const pens = new Set<number>()
  let penUpAt = -Infinity
  let penSeen = false
  const isPalm = () => pens.size > 0 || performance.now() - penUpAt < PALM_MS
  // The pen is a pen for palm rejection, also with strokes turned off.
  const palm = createPalmGuard(isPalm, true)

  const input = createBoardInput({
    element: surface,
    penStroke,
    longPress: settings.toggle('longPress'),
    cellAt(x, y) {
      if (!state || !board || !layout) return null
      const rect = board.element.getBoundingClientRect()
      const col = Math.floor((x - rect.left - 1) / layout.cell)
      const row = Math.floor((y - rect.top - 1) / layout.cell)
      if (col < -1 || row < -1 || col > layout.cols || row > layout.rows) return null
      // The outer lines belong to the cells next to them.
      const inside = (value: number, count: number) => Math.min(count - 1, Math.max(0, value))
      return fromView(inside(row, layout.rows) * layout.cols + inside(col, layout.cols), state, layout.transposed)
    },
    cellSize: () => layout?.cell ?? 1,
    canHold: (cell) => !!state && canHold(state.status, state.cells[cell]),
    isPalm,
    penSeen: () => penSeen,
    palmLifted: () => palm.palmLifted(),
    onTap: (cell) => act(cell, tap(cell)),
    onHold: (cell) => act(cell, holdAction(flagMode)),
    onStroke: (cell) => act(cell, state && strokeAction(state.status)),
    onSecondary: (cell) => act(cell, 'flag'),
  })

  const tap = (cell: number): Action =>
    state && tapAction(state.status, state.cells[cell], flagMode, openAroundOn)

  function act(cell: number, action: Action): void {
    current = cell
    board?.setTabStop(cell)
    if (!action) return
    const change = action === 'start' ? null : { open: openCell, flag: toggleFlag, openAround }[action]
    const changed = change ? apply((s) => change(s, cell)) : start(cell)
    if (changed && haptics && state) vibrate(hapticFor(action, state.status))
  }

  function start(cell: number): boolean {
    const started = apply((s) => {
      const { simple } = LEVELS.find((l) => l.id === s.level)!
      return startGame(s, cell, generateMines(s, cell, { simple }))
    })
    if (state) recordStarted(store, state.level)
    // Laying the mines is not playing time.
    if (visibleSince !== null) visibleSince = performance.now()
    return started
  }

  /** Returns whether the change did anything. */
  function apply(change: (current: MinesweeperState) => MinesweeperState): boolean {
    if (!state) return false
    countTime()
    const next = change(state)
    if (next === state) return false
    const before = state.status
    state = next
    save()
    render()
    if (next.status !== before) {
      clearTimeout(lostTimer)
      status.textContent = next.status === 'won' ? 'You won' : next.status === 'lost' ? 'You hit a mine' : ''
      schedule()
      if (next.status === 'won') {
        recordWon(store, next)
        void showWon(next)
      } else if (next.status === 'lost') lostTimer = window.setTimeout(() => void showLost(), LOST_DELAY_MS)
    }
    return true
  }

  function toggleMode(): void {
    flagMode = !flagMode
    store.set(UI_KEY, { flagMode })
    render()
  }

  function render(): void {
    if (state) board?.render(computeView(state))
    controls.update({
      minesLeft: !state ? null : state.status === 'won' ? 0 : minesLeft(state),
      flagMode,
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
      const left = minesLeft(state)
      parts.push(`${left} ${left === 1 ? 'mine' : 'mines'}`)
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
    layout = computeLayout({ width, height, rem }, state ?? { cols: 9, rows: 13 })
    root.setAttribute('data-layout', layout.mode)
    controls.applyLayout(layout)
    if (state) board?.applyLayout(layout)
  }

  /** A board element per game: the size may differ. */
  function showBoard(): void {
    if (!state) return
    board = createBoard(state)
    surface.replaceChildren(board.element)
    current = state.start ?? Math.floor(state.rows / 2) * state.cols + Math.floor(state.cols / 2)
    size = ''
    relayout()
    board.setTabStop(current)
    render()
    schedule()
  }

  async function showWon(won: MinesweeperState): Promise<void> {
    const best = loadStats(store)[won.level].bestMs
    const message = [
      `${levelName(won)} in ${formatTime(won.elapsedMs)}.`,
      best === null ? '' : `Best time: ${formatTime(best)}.`,
      won.assisted ? 'This game was assisted, so it does not count for best times.' : '',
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

  async function showLost(): Promise<void> {
    const choice = await context.choose({
      title: 'You hit a mine',
      message: 'A game continued with undo or retry does not count for best times.',
      options: [
        { id: 'undo', label: 'Undo and continue', primary: true },
        { id: 'retry', label: 'Retry this board' },
        { id: 'new', label: 'New game' },
      ],
      cancelLabel: 'View board',
    })
    if (!alive) return
    if (choice === 'undo') apply(undo)
    else if (choice === 'retry') apply(retry)
    else if (choice === 'new') void chooseNewGame()
  }

  async function chooseNewGame(): Promise<void> {
    if (choosing) return
    clearTimeout(lostTimer)
    input.cancel()
    const stats = loadStats(store)
    const losing = state?.status === 'playing'
    choosing = true
    const choice = await context.choose({
      title: 'New game',
      message: losing
        ? `Your current ${levelName(state!)} game (${Math.floor(progress(state!) * 100)}% opened) will be lost.`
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
    state = newGame(level.id, chooseGrid(area(), level))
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
        const at = toView(focused, state, layout.transposed)
        const row = Math.floor(at / layout.cols) + step[0]
        const col = (at % layout.cols) + step[1]
        if (row < 0 || row >= layout.rows || col < 0 || col >= layout.cols) return
        current = fromView(row * layout.cols + col, state, layout.transposed)
      }
      board.setTabStop(current)
      board.cells[current].focus()
    } else if (key === 'm') toggleMode()
    else if (focused >= 0 && (key === 'enter' || key === ' ' || key === 'f')) {
      event.preventDefault()
      if (!event.repeat) act(focused, key === 'f' ? 'flag' : tap(focused))
    }
  }

  /** Activation by assistive technology; pointer taps are handled by the board input. */
  function onBoardClick(event: MouseEvent): void {
    const node = (event.target as Element).closest<HTMLElement>('[data-cell]')
    if (event.detail !== 0 || !node) return
    const cell = Number(node.dataset.cell)
    act(cell, tap(cell))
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
      clearTimeout(lostTimer)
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

export const minesweeperModule: GameModule = { mount }
