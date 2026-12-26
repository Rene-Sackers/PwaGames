/** Taps, long presses and pen strokes on a board of square cells. */
const LONG_PRESS_MS = 450
/** Distances as a fraction of a cell. */
const HOLD_SLOP = 1 / 3
const TAP_SLOP = 0.5
const STROKE_LENGTH = 0.4

export interface Release {
  pointerType: string
  /** Farthest the pointer got from where it went down, in cells. */
  moved: number
  /** The long press already acted. */
  held: boolean
}

export function releaseKind({ pointerType, moved, held }: Release, penStroke: boolean): 'tap' | 'stroke' | null {
  if (held) return null
  if (penStroke && pointerType === 'pen') return moved > STROKE_LENGTH ? 'stroke' : 'tap'
  return moved <= TAP_SLOP ? 'tap' : null
}

export interface BoardInputOptions {
  element: HTMLElement
  /** False: the pen behaves like a finger. */
  penStroke: boolean
  longPress: boolean
  /** The board cell under a viewport point. */
  cellAt(x: number, y: number): number | null
  cellSize(): number
  canHold(cell: number): boolean
  isPalm(): boolean
  /** True once a pen is in use: a finger that stays down is then the hand, not a long press. */
  penSeen(): boolean
  /** True if the pointer lifting now was a palm that had been resting there. */
  palmLifted(): boolean
  onTap(cell: number): void
  onHold(cell: number): void
  onStroke(cell: number): void
  /** Right mouse button. */
  onSecondary(cell: number): void
}

export interface BoardInput {
  /** Forgets the finger or pen that is down. */
  cancel(): void
  /** Forgets only a finger: the pen has come down, so it was a palm. */
  cancelTouch(): void
  destroy(): void
}

interface Press {
  id: number
  pointerType: string
  cell: number
  x: number
  y: number
  moved: number
  held: boolean
  timer: number
}

export function createBoardInput(options: BoardInputOptions): BoardInput {
  const { element } = options
  let press: Press | null = null

  function cancel(): void {
    if (press) clearTimeout(press.timer)
    press = null
  }

  const isHand = (pointerType: string) => pointerType === 'touch' && options.penSeen()

  function hold(): void {
    if (!press || (press.pointerType === 'touch' && options.isPalm())) return
    press.held = true
    if (!isHand(press.pointerType)) options.onHold(press.cell)
  }

  function onDown(event: PointerEvent): void {
    const { pointerType, pointerId: id, clientX: x, clientY: y } = event
    event.preventDefault()
    if (pointerType === 'touch' && (options.isPalm() || press?.pointerType === 'pen')) return
    const cell = options.cellAt(x, y)
    if (cell === null) return
    if (pointerType === 'mouse' && event.button === 2) return options.onSecondary(cell)
    if (event.button > 0) return
    cancel()
    press = { id, pointerType, cell, x, y, moved: 0, held: false, timer: 0 }
    if (isHand(pointerType) || (options.longPress && pointerType !== 'mouse' && options.canHold(cell))) {
      press.timer = window.setTimeout(hold, LONG_PRESS_MS)
    }
    try {
      element.setPointerCapture(id)
    } catch {
      // The pointer is already gone; its events still arrive while over the board.
    }
  }

  function onMove(event: PointerEvent): void {
    if (press?.id !== event.pointerId) return
    const distance = Math.hypot(event.clientX - press.x, event.clientY - press.y) / options.cellSize()
    press.moved = Math.max(press.moved, distance)
    if (press.moved > HOLD_SLOP && !isHand(press.pointerType)) clearTimeout(press.timer)
  }

  function onUp(event: PointerEvent): void {
    if (press?.id !== event.pointerId) return
    onMove(event)
    const done = press
    cancel()
    if (done.pointerType === 'touch' && options.palmLifted()) return
    const kind = releaseKind(done, options.penStroke)
    if (kind === 'tap') options.onTap(done.cell)
    else if (kind === 'stroke') options.onStroke(done.cell)
  }

  function onCancel(event: PointerEvent): void {
    if (press?.id === event.pointerId) cancel()
  }

  const prevent = (event: Event) => event.preventDefault()
  const listeners: [string, (event: never) => void][] = [
    ['pointerdown', onDown],
    ['pointermove', onMove],
    ['pointerup', onUp],
    ['pointercancel', onCancel],
    // Against iPadOS Scribble, double-tap zoom, callouts, selection and context menus.
    ['touchstart', prevent],
    ['touchmove', prevent],
    ['dblclick', prevent],
    ['contextmenu', prevent],
    ['selectstart', prevent],
    ['dragstart', prevent],
  ]
  for (const [type, listener] of listeners) element.addEventListener(type, listener as EventListener, { passive: false })

  return {
    cancel,
    cancelTouch() {
      if (press?.pointerType === 'touch') cancel()
    },
    destroy() {
      cancel()
      for (const [type, listener] of listeners) element.removeEventListener(type, listener as EventListener)
    },
  }
}
