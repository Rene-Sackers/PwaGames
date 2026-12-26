/** Places a board of square cells and a group of tools on a game screen, without scrolling. */
export interface Grid {
  cols: number
  rows: number
}

/** Largest board: cells along the short and the long side. */
export interface GridLimits {
  short: number
  long: number
  /** Fewest cells on a side, however small the screen is. */
  minSide?: number
  /** Smallest cell a new board is planned with, in CSS px. */
  minCell?: number
}

/** How much larger cells must get before the tools go to the unusual side. */
const MODE_GAIN = 1.05

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export interface Area {
  width: number
  height: number
  rem: number
}

export interface Layout extends Grid {
  /** Where the tools go. */
  mode: 'below' | 'beside'
  /** The board is turned to fit the screen; `cols` and `rows` are what is on screen. */
  transposed: boolean
  cell: number
  board: Box
  tools: Box
  gap: number
}

type Mode = Layout['mode']

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function frame({ width, height, rem }: Area) {
  const pad = clamp(Math.round(Math.min(width, height) * 0.01), 2, 16)
  const gap = clamp(Math.round(rem * 0.5), 4, 14)
  const w = width - 2 * pad
  const h = height - 2 * pad
  const toolsHeight = clamp(Math.round(h * 0.08), 48, 88)
  const side = clamp(Math.round(w * 0.14), 92, 180)
  const space = (mode: Mode) =>
    mode === 'below' ? { width: w, height: h - toolsHeight - gap } : { width: w - side - gap, height: h }
  // The usual side first, so that it wins a tie.
  const modes: Mode[] = width <= height ? ['below', 'beside'] : ['beside', 'below']
  return { pad, gap, w, h, toolsHeight, side, space, modes }
}

/** Whole pixels; one is kept for the board's outer line. */
const cellFor = (space: { width: number; height: number }, cols: number, rows: number) =>
  Math.max(4, Math.floor(Math.min((space.width - 1) / cols, (space.height - 1) / rows)))

/** Size of a new board: the most cells of at least `minCell`, within the limits. */
export function chooseGrid(area: Area, { short, long, minSide = 8, minCell = 38 }: GridLimits): Grid {
  const { space, modes } = frame(area)
  const candidates = modes.map((mode) => {
    const free = space(mode)
    const narrow = free.width <= free.height
    const fit = (length: number, max: number) => clamp(Math.floor((length - 1) / minCell), minSide, max)
    const cols = fit(free.width, narrow ? short : long)
    const rows = fit(free.height, narrow ? long : short)
    return { cols, rows, count: cols * rows, cell: cellFor(free, cols, rows) }
  })
  const usable = (cell: number) => Math.min(cell, minCell)
  // Tappable cells first, then more of them, then larger ones.
  const { cols, rows } = candidates.reduce((best, c) =>
    (usable(c.cell) - usable(best.cell) || c.count - best.count || c.cell - best.cell) > 0 ? c : best,
  )
  return { cols, rows }
}

/** Fits an existing board, transposed or not, with the tools where the cells get clearly largest. */
export function computeLayout(area: Area, grid: Grid, toolCount = 4): Layout {
  const { pad, gap, w, h, toolsHeight, side, space, modes } = frame(area)
  let mode = modes[0]
  let transposed = false
  let cell = 0
  let bestScore = 0
  for (const turned of [false, true]) {
    for (const m of modes) {
      const size = cellFor(space(m), turned ? grid.rows : grid.cols, turned ? grid.cols : grid.rows)
      const score = m === modes[0] ? size * MODE_GAIN : size
      if (score > bestScore) [mode, transposed, cell, bestScore] = [m, turned, size, score]
    }
  }
  const cols = transposed ? grid.rows : grid.cols
  const rows = transposed ? grid.cols : grid.rows
  const width = cols * cell + 1
  const height = rows * cell + 1
  const half = (space: number) => pad + Math.max(0, Math.floor(space / 2))
  const layout = { mode, transposed, cols, rows, cell, gap }

  if (mode === 'below') {
    const y = half(h - height - gap - toolsHeight)
    const row = Math.min(w, Math.max(width, 420))
    return {
      ...layout,
      board: { x: half(w - width), y, width, height },
      tools: { x: half(w - row), y: y + height + gap, width: row, height: toolsHeight },
    }
  }
  const x = half(w - width - gap - side)
  const y = half(h - height)
  const stack = Math.min(h, toolCount * clamp(Math.round(h * 0.14), 48, 96) + (toolCount - 1) * gap)
  return {
    ...layout,
    board: { x, y, width, height },
    // Level with the bottom of the board, where the hand is; a low board cannot hold them all.
    tools: { x: x + width + gap, y: Math.max(pad, y + height - stack), width: side, height: stack },
  }
}

/** Board index to on-screen index and back, with columns shown as rows when transposed. */
export const toView = (cell: number, grid: Grid, transposed: boolean): number =>
  transposed ? (cell % grid.cols) * grid.rows + Math.floor(cell / grid.cols) : cell

export const fromView = (index: number, grid: Grid, transposed: boolean): number =>
  transposed ? toView(index, { cols: grid.rows, rows: grid.cols }, true) : index
