import type { InkPoint, InkResult, InterpretInk, Stroke } from '../../../handwriting/types'
import type { CellIndex } from '../types'
import { FAR_MARGIN, cellAt, strokeBelongsTo, strokeBounds, withinCell } from './geometry'
import type { BoardGeometry } from './geometry'

const PALM_MS = 500
/** A finger or mouse that wandered further than this (fraction of a cell) was not a tap. */
const TAP_SLOP = 0.5

export interface PenLayerOptions {
  board: HTMLElement
  canvas: HTMLCanvasElement
  /** False: the pen behaves like a finger. */
  writing: boolean
  delayMs: number
  interpret: InterpretInk
  isSelected(cell: CellIndex): boolean
  onTap(cell: CellIndex): void
  onInk(cell: CellIndex, result: InkResult): void
  /** True if the pointer lifting now was a palm that had been resting there. */
  palmLifted(): boolean
}

export interface PenLayer {
  /** True while a touch is probably a resting palm. */
  isPalm(): boolean
  /** Finalises the pending ink now, before anything else changes the board. */
  flush(): void
  resize(geometry: BoardGeometry, size: number): void
  destroy(): void
}

export function createPenLayer(options: PenLayerOptions): PenLayer {
  const { board, canvas } = options
  // Not `desynchronized`: that may put the canvas in an opaque overlay, which hides the board.
  const context = canvas.getContext('2d')
  let geometry: BoardGeometry = { offsets: [0, 0, 0, 0, 0, 0, 0, 0, 0], cell: 1 }
  let origin = { x: 0, y: 0 }
  /** Finished strokes waiting for more. */
  let strokes: Stroke[] = []
  let inkCell: CellIndex = 0
  let color = ''
  let active: { id: number; points: InkPoint[]; color: string } | null = null
  let tap: { id: number; cell: CellIndex; x: number; y: number } | null = null
  let penUpAt = -Infinity
  let timer = 0

  const local = (event: PointerEvent): InkPoint => ({
    x: event.clientX - origin.x,
    y: event.clientY - origin.y,
    t: event.timeStamp,
  })

  function inkColor(cell: CellIndex): string {
    const token = options.isSelected(cell) ? '--ink-selected-color' : '--ink-color'
    return getComputedStyle(board).getPropertyValue(token).trim()
  }

  function draw(points: readonly InkPoint[], from: number, stroke: string): void {
    if (!context) return
    context.strokeStyle = stroke
    context.lineWidth = Math.max(2, geometry.cell * 0.055)
    context.lineCap = 'round'
    context.lineJoin = 'round'
    context.beginPath()
    const start = points[Math.max(0, from - 1)]
    context.moveTo(start.x, start.y)
    // A single point still has to show as a dot.
    if (points.length === 1) context.lineTo(start.x + 0.01, start.y)
    for (let i = Math.max(1, from); i < points.length; i++) context.lineTo(points[i].x, points[i].y)
    context.stroke()
  }

  function erase(list: readonly Stroke[]): void {
    if (!context || !list.length) return
    const { left, top, right, bottom } = strokeBounds(list.flat())
    const margin = Math.max(2, geometry.cell * 0.055) + 2
    context.clearRect(left - margin, top - margin, right - left + 2 * margin, bottom - top + 2 * margin)
  }

  /** Erasing one piece of ink may cut into what has to stay visible. */
  function redraw(): void {
    for (const stroke of strokes) draw(stroke, 0, color)
    if (active) draw(active.points, 0, active.color)
  }

  function finalise(result?: InkResult): void {
    clearTimeout(timer)
    if (!strokes.length) return
    const done = strokes
    const cell = inkCell
    strokes = []
    erase(done)
    redraw()
    options.onInk(cell, result ?? options.interpret(done, { cellSize: geometry.cell }))
  }

  function wait(): void {
    clearTimeout(timer)
    if (strokes.length) timer = window.setTimeout(() => finalise(), options.delayMs)
  }

  function endStroke(): void {
    if (!active) return
    const { points, color: strokeColor } = active
    active = null
    penUpAt = performance.now()
    if (strokes.length && !strokeBelongsTo(points, inkCell, geometry, strokes)) {
      const previous = strokes
      strokes = []
      erase(previous)
      draw(points, 0, strokeColor)
      options.onInk(inkCell, options.interpret(previous, { cellSize: geometry.cell }))
    }
    if (!strokes.length) {
      inkCell = cellAt(points[0].x, points[0].y, geometry)
      color = strokeColor
    }
    strokes.push(points)
    const result = options.interpret(strokes, { cellSize: geometry.cell })
    // No need to wait: a scribble is complete, and a lone tap is not the start of a digit.
    if (result.kind === 'scribble' || (result.kind === 'tap' && strokes.length === 1)) finalise(result)
    else wait()
  }

  function onDown(event: PointerEvent): void {
    const pen = event.pointerType === 'pen'
    if (event.pointerType === 'touch' && isPalm()) return
    if (event.button > 0) return
    const rect = board.getBoundingClientRect()
    origin = { x: rect.left, y: rect.top }
    const point = local(event)
    const cell = cellAt(point.x, point.y, geometry)
    event.preventDefault()

    if (pen && options.writing) {
      if (active) return
      tap = null
      clearTimeout(timer)
      if (strokes.length && !withinCell(point.x, point.y, inkCell, geometry, FAR_MARGIN)) finalise()
      active = { id: event.pointerId, points: [point], color: inkColor(strokes.length ? inkCell : cell) }
      capture(event.pointerId)
      draw(active.points, 0, active.color)
    } else {
      if (!pen) finalise()
      tap = { id: event.pointerId, cell, x: point.x, y: point.y }
      capture(event.pointerId)
    }
  }

  function capture(id: number): void {
    try {
      board.setPointerCapture(id)
    } catch {
      // The pointer is already gone; its events still arrive while over the board.
    }
  }

  function add(event: PointerEvent): void {
    if (!active) return
    const coalesced = event.getCoalescedEvents?.() ?? []
    const from = active.points.length
    for (const e of coalesced.length ? coalesced : [event]) active.points.push(local(e))
    draw(active.points, from, active.color)
  }

  function onMove(event: PointerEvent): void {
    if (active?.id === event.pointerId) add(event)
  }

  function onUp(event: PointerEvent): void {
    if (active?.id === event.pointerId) {
      add(event)
      endStroke()
    } else if (tap?.id === event.pointerId) {
      const { cell, x, y } = tap
      tap = null
      const point = local(event)
      if (!options.palmLifted() && Math.hypot(point.x - x, point.y - y) <= TAP_SLOP * geometry.cell) options.onTap(cell)
    }
  }

  function onCancel(event: PointerEvent): void {
    if (tap?.id === event.pointerId) tap = null
    if (active?.id !== event.pointerId) return
    const { points } = active
    active = null
    penUpAt = performance.now()
    erase([points])
    redraw()
    wait()
  }

  /** Follows a normal pointerup, where nothing is left to do. */
  function onLostCapture(event: PointerEvent): void {
    if (active?.id === event.pointerId) endStroke()
  }

  const isPalm = () => active !== null || performance.now() - penUpAt < PALM_MS
  const prevent = (event: Event) => event.preventDefault()

  const listeners: [string, (event: never) => void][] = [
    ['pointerdown', onDown],
    ['pointermove', onMove],
    ['pointerup', onUp],
    ['pointercancel', onCancel],
    ['lostpointercapture', onLostCapture],
    // Against iPadOS Scribble, double-tap zoom, callouts, selection and context menus.
    ['touchstart', prevent],
    ['touchmove', prevent],
    ['dblclick', prevent],
    ['contextmenu', prevent],
    ['selectstart', prevent],
    ['dragstart', prevent],
  ]
  for (const [type, listener] of listeners) board.addEventListener(type, listener as EventListener, { passive: false })

  return {
    isPalm,
    flush: () => finalise(),
    resize(next, size) {
      geometry = next
      const ratio = window.devicePixelRatio || 1
      const pixels = Math.round(size * ratio)
      canvas.width = pixels
      canvas.height = pixels
      context?.setTransform(pixels / size, 0, 0, pixels / size, 0, 0)
    },
    destroy() {
      clearTimeout(timer)
      for (const [type, listener] of listeners) board.removeEventListener(type, listener as EventListener)
    },
  }
}
