import type { GameContext, GameModule } from '../../../core/game'
import { el } from '../../../app/dom'
import { formatTime } from '../../../app/formatTime'
import { NEW_GAME_ICON } from '../../../app/icons'
import { interpretInk } from '../../../handwriting'
import type { InkResult } from '../../../handwriting/types'
import {
  addElapsed, canRedo, canUndo, clearCell, newGame, placeValue, progress, redo, remainingCounts, setValue,
  toggleNote, undo,
} from '../engine/game'
import { loadGame, loadStats, recordSolved, recordStarted, saveGame } from '../engine/persistence'
import { createPuzzle } from '../engine/puzzles'
import { DIFFICULTIES } from '../types'
import type { CellIndex, Digit, SudokuState } from '../types'
import { createBoard } from './board'
import { createControls } from './controls'
import { computeLayout } from './layout'
import { createPalmGuard } from '../../../app/palmGuard'
import { createPenLayer } from './penLayer'
import { computeView } from './viewState'
import type { MistakeMode, ViewOptions } from './viewState'
import './sudoku.css'

const UI_KEY = 'ui'

interface UiState {
  selected: CellIndex | null
  notesMode: boolean
}

function mount(host: HTMLElement, context: GameContext) {
  const { settings, store } = context
  const view: ViewOptions = {
    highlightLines: settings.toggle('highlightLines'),
    highlightBox: settings.toggle('highlightBox'),
    highlightSame: settings.toggle('highlightSame'),
    mistakes: settings.choice('mistakes') as MistakeMode,
  }
  const penInput = settings.toggle('penInput')
  const scribbleErase = settings.toggle('scribbleErase')
  const autoRemoveNotes = settings.toggle('autoRemoveNotes')
  const showRemaining = settings.toggle('showRemaining')
  const showTimer = settings.toggle('showTimer')

  let alive = true
  let choosing = false
  let state = loadGame(store)
  const saved = store.get<Partial<UiState>>(UI_KEY)
  const ui: UiState = {
    selected: state && Number.isInteger(saved?.selected) && saved!.selected! >= 0 && saved!.selected! < 81 ? saved!.selected! : null,
    notesMode: saved?.notesMode === true,
  }
  let focusDigit: Digit | null = null
  let visibleSince = document.visibilityState === 'hidden' ? null : performance.now()
  let timer = 0

  const board = createBoard()
  const controls = createControls({
    digit: (digit) => command(() => enterDigit(digit)),
    notes: () => command(toggleNotesMode),
    clear: () => command(clearSelected),
    undo: () => command(() => apply(undo)),
    redo: () => command(() => apply(redo)),
  })
  const status = el('p', { class: 'visually-hidden', role: 'status' })
  const root = el('div', { class: 'sudoku' }, board.element, controls.numbers, controls.tools, status)

  const pen = createPenLayer({
    board: board.element,
    canvas: board.canvas,
    writing: penInput,
    delayMs: Number(settings.choice('recognitionDelay')),
    interpret: interpretInk,
    isSelected: (cell) => cell === ui.selected,
    onTap: (cell) => select(cell === ui.selected ? null : cell),
    onInk,
    palmLifted: () => palm.palmLifted(),
  })
  const palm = createPalmGuard(() => pen.isPalm(), penInput)

  function saveUi(): void {
    store.set(UI_KEY, ui)
  }

  function render(): void {
    if (!state) return
    board.render(computeView(state, { cell: ui.selected, digit: focusDigit }, view))
    board.setTabStop(ui.selected ?? 0)
    controls.update({
      counts: remainingCounts(state),
      showRemaining,
      notesMode: ui.notesMode,
      canUndo: canUndo(state),
      canRedo: canRedo(state),
    })
    renderSubtitle()
  }

  function renderSubtitle(): void {
    if (!state) return
    const name = DIFFICULTIES.find((d) => d.id === state!.puzzle.difficulty)!.name
    const detail =
      state.status === 'solved' ? 'Solved' : showTimer ? `${Math.floor(state.elapsedMs / 60000)} min` : ''
    context.setSubtitle(detail ? `${name} · ${detail}` : name)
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

  function select(cell: CellIndex | null): void {
    ui.selected = cell
    focusDigit = null
    saveUi()
    render()
  }

  function apply(change: (current: SudokuState) => SudokuState): void {
    if (!state || state.status !== 'playing') return
    countTime()
    const next = change(state)
    if (next === state) return
    state = next
    save()
    render()
    if (next.status === 'solved') {
      clearTimeout(timer)
      recordSolved(store, next.puzzle.difficulty, next.elapsedMs)
      status.textContent = 'Puzzle solved'
      void showSolved(next)
    }
  }

  function enterDigit(digit: Digit): void {
    const cell = ui.selected
    if (cell === null) {
      if (!view.highlightSame) return
      focusDigit = focusDigit === digit ? null : digit
      render()
    } else if (ui.notesMode) apply((s) => toggleNote(s, cell, digit))
    else apply((s) => setValue(s, cell, digit, { autoRemoveNotes }))
  }

  function clearSelected(): void {
    const cell = ui.selected
    if (cell !== null) apply((s) => clearCell(s, cell))
  }

  function toggleNotesMode(): void {
    ui.notesMode = !ui.notesMode
    saveUi()
    render()
  }

  function onInk(cell: CellIndex, result: InkResult): void {
    if (!alive || !state) return
    if (result.kind === 'tap') return select(cell === ui.selected ? null : cell)
    if (state.puzzle.givens[cell] !== 0) return
    if (result.kind === 'digit') {
      const { digit } = result.recognition
      // Notes keep the selection, so you can pencil in several cells while looking at one.
      if (ui.notesMode) return apply((s) => toggleNote(s, cell, digit))
      select(cell)
      apply((s) => placeValue(s, cell, digit, { autoRemoveNotes }))
    } else if (result.kind === 'scribble' && scribbleErase) {
      if (!ui.notesMode) select(cell)
      apply((s) => clearCell(s, cell))
    }
  }

  /** Every button and key finishes the pending handwriting first. */
  function command(run: () => void): void {
    if (!state) return
    pen.flush()
    run()
  }

  async function showSolved(solved: SudokuState): Promise<void> {
    const { difficulty } = solved.puzzle
    const best = loadStats(store)[difficulty].bestMs
    const name = DIFFICULTIES.find((d) => d.id === difficulty)!.name
    const choice = await context.choose({
      title: 'Puzzle solved',
      message: `${name} in ${formatTime(solved.elapsedMs)}. Best time: ${formatTime(best ?? solved.elapsedMs)}.`,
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
    pen.flush()
    const stats = loadStats(store)
    const current = state
    const losing =
      current?.status === 'playing' &&
      (current.notes.some(Boolean) || current.values.some((v, i) => v !== current.puzzle.givens[i]))
    choosing = true
    const choice = await context.choose({
      title: 'New game',
      message: losing
        ? `Your current ${DIFFICULTIES.find((d) => d.id === current.puzzle.difficulty)!.name} game (${Math.floor(progress(current) * 100)}% filled) will be lost.`
        : 'Choose a difficulty.',
      options: DIFFICULTIES.map(({ id, name, description }) => {
        const best = stats[id].bestMs
        return { id, label: name, description: best === null ? description : `${description}. Best ${formatTime(best)}` }
      }),
      cancelLabel: current ? (losing ? 'Keep playing' : 'Cancel') : 'Back to menu',
    })
    choosing = false
    if (!alive) return
    const difficulty = DIFFICULTIES.find((d) => d.id === choice)?.id
    if (!difficulty) {
      if (!state) context.exitToMenu()
      return
    }
    const { puzzle, seedIndex } = createPuzzle(difficulty, { avoid: stats[difficulty].recentSeeds })
    state = newGame(puzzle)
    if (visibleSince !== null) visibleSince = performance.now()
    recordStarted(store, difficulty, seedIndex)
    ui.notesMode = false
    status.textContent = ''
    save()
    select(null)
    schedule()
  }

  function onKey(event: KeyboardEvent): void {
    if (!state || event.altKey || event.defaultPrevented || document.querySelector('.overlay')) return
    const key = event.key.toLowerCase()
    if (event.ctrlKey || event.metaKey) {
      if (key !== 'z' && key !== 'y') return
      event.preventDefault()
      command(() => apply(key === 'y' || event.shiftKey ? redo : undo))
      return
    }
    const step = { arrowup: -9, arrowdown: 9, arrowleft: -1, arrowright: 1 }[key]
    const focused = board.cells.indexOf(document.activeElement as HTMLElement)
    if (step !== undefined) {
      event.preventDefault()
      command(() => {
        const from = ui.selected ?? (focused >= 0 ? focused : null)
        let next = from === null ? 40 : from + step
        if (from !== null && Math.abs(step) === 1 && Math.floor(next / 9) !== Math.floor(from / 9)) next = from
        if (next < 0 || next > 80) next = from!
        select(next)
        if (focused >= 0) board.cells[next].focus()
      })
    } else if (/^[1-9]$/.test(key)) command(() => enterDigit(Number(key) as Digit))
    else if (key === '0' || key === 'backspace' || key === 'delete') {
      event.preventDefault()
      command(clearSelected)
    } else if (key === 'n') command(toggleNotesMode)
    else if ((key === 'enter' || key === ' ') && focused >= 0) {
      event.preventDefault()
      command(() => select(focused === ui.selected ? null : focused))
    }
  }

  /** Activation by assistive technology; pointer taps are handled by the pen layer. */
  function onBoardClick(event: MouseEvent): void {
    const cell = (event.target as Element).closest<HTMLElement>('[data-cell]')
    if (event.detail === 0 && cell) command(() => select(Number(cell.dataset.cell)))
  }

  // On the document, so that the header and dialogs ignore a palm too.
  const pointerListeners: [string, (event: PointerEvent) => void][] = [
    ['pointerdown', (event) => palm.down(event.pointerId, event.pointerType)],
    ['pointerup', (event) => palm.up(event.pointerId, event.pointerType)],
    ['pointercancel', (event) => palm.cancel(event.pointerId)],
  ]
  const onClickCapture = (event: MouseEvent) => {
    if (palm.blocksClick(event.detail)) event.stopPropagation()
  }

  function leave(): void {
    pen.flush()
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

  let size = ''
  function relayout(): void {
    const width = host.clientWidth
    const height = host.clientHeight
    const key = `${width}x${height}@${window.devicePixelRatio}`
    if (key === size || !width || !height) return
    size = key
    pen.flush()
    const style = getComputedStyle(board.element)
    const thin = parseInt(style.getPropertyValue('--board-line-width'), 10) || 1
    const thick = parseInt(style.getPropertyValue('--board-line-strong-width'), 10) || 2
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
    const layout = computeLayout({ width, height, rem, thin, thick })
    root.setAttribute('data-layout', layout.mode)
    board.applyLayout(layout, thin, thick)
    controls.applyLayout(layout)
    pen.resize(layout, layout.board.width)
  }

  host.append(root)
  relayout()
  const observer = new ResizeObserver(relayout)
  observer.observe(host)
  document.addEventListener('keydown', onKey)
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pagehide', leave)
  for (const [type, listener] of pointerListeners) document.addEventListener(type, listener as EventListener, true)
  document.addEventListener('click', onClickCapture, true)
  board.element.addEventListener('click', onBoardClick)
  context.setHeaderActions([{ id: 'new-game', label: 'New game', icon: NEW_GAME_ICON, onSelect: () => void chooseNewGame() }])

  if (state) {
    render()
    schedule()
  } else void chooseNewGame()

  return {
    unmount() {
      leave()
      alive = false
      pen.destroy()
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

export const sudokuModule: GameModule = { mount }
