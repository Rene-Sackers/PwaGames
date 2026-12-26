import type { BoardGeometry } from './geometry'

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export interface Layout extends BoardGeometry {
  mode: 'portrait' | 'landscape' | 'pad'
  board: Box
  numbers: Box & { columns: number }
  tools: Box & { columns: number }
  gap: number
}

export interface LayoutInput {
  width: number
  height: number
  rem: number
  /** Widths of the thin and the box lines in px. */
  thin: number
  thick: number
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** Space between number buttons; a single row of nine has none to spare. */
export const numbersGap = ({ width, columns }: Layout['numbers'], gap: number): number =>
  columns === 9 ? Math.min(gap, Math.floor(width / 90)) : gap

/** Everything in whole pixels, so that lines and cells stay crisp. */
export function computeLayout({ width, height, rem, thin, thick }: LayoutInput): Layout {
  const pad = clamp(Math.round(Math.min(width, height) * 0.012), 2, 16)
  const gap = clamp(Math.round(rem * 0.5), 4, 14)
  const w = width - 2 * pad
  const h = height - 2 * pad
  const lines = 6 * thin + 4 * thick
  const cellFor = (available: number) => Math.max(8, Math.floor((available - lines) / 9))
  const offsetsFor = (cell: number) =>
    Array.from({ length: 9 }, (_, i) => i * cell + (Math.floor(i / 3) + 1) * thick + (i - Math.floor(i / 3)) * thin)
  const make = (
    mode: Layout['mode'],
    cell: number,
    board: Box,
    numbers: Layout['numbers'],
    tools: Layout['tools'],
  ): Layout => ({ mode, cell, offsets: offsetsFor(cell), board, numbers, tools, gap })
  const square = (x: number, y: number, size: number): Box => ({ x, y, width: size, height: size })
  const half = (space: number) => pad + Math.max(0, Math.floor(space / 2))

  const portrait = (columns: 9 | 5): Layout => {
    const nh = clamp(Math.round(h * 0.085), 44, 104)
    const th = clamp(Math.round(h * 0.07), 44, 76)
    const numbersHeight = columns === 9 ? nh : 2 * nh + gap
    const cell = cellFor(Math.min(w, h - numbersHeight - th - 2 * gap))
    const size = 9 * cell + lines
    // 428 px holds nine 44 px buttons.
    const row = Math.min(w, Math.max(size, 428))
    const y = half(h - size - numbersHeight - th - 2 * gap)
    return make(
      'portrait',
      cell,
      square(half(w - size), y, size),
      { x: half(w - row), y: y + size + gap, width: row, height: numbersHeight, columns },
      { x: half(w - row), y: y + size + numbersHeight + 2 * gap, width: row, height: th, columns: 4 },
    )
  }

  const landscape = (): Layout => {
    const nh = clamp(Math.round(h * 0.1), 44, 96)
    const side = clamp(Math.round(w * 0.18), 120, 240)
    const cell = cellFor(Math.min(h - nh - gap, w - side - 2 * gap))
    const size = 9 * cell + lines
    const x = half(w - size - 2 * gap - side)
    const y = half(h - size - gap - nh)
    const th = Math.min(size, 4 * clamp(Math.round(h * 0.11), 48, 84) + 3 * gap)
    return make(
      'landscape',
      cell,
      square(x, y, size),
      { x, y: y + size + gap, width: size, height: nh, columns: 9 },
      { x: x + size + 2 * gap, y: y + size - th, width: side, height: th, columns: 1 },
    )
  }

  const sidePad = (): Layout => {
    const minSide = 3 * 44 + 2 * gap
    const cell = cellFor(Math.min(h, w - minSide - 2 * gap))
    const size = 9 * cell + lines
    const side = clamp(w - size - 2 * gap, minSide, 280)
    const button = clamp(Math.floor((h - 5 * gap) / 5), 28, 72)
    const padHeight = 3 * button + 2 * gap
    const toolsHeight = 2 * button + gap
    const x = half(w - size - 2 * gap - side)
    const top = half(h - padHeight - 2 * gap - toolsHeight)
    const sideX = x + size + 2 * gap
    return make(
      'pad',
      cell,
      square(x, half(h - size), size),
      { x: sideX, y: top, width: side, height: padHeight, columns: 3 },
      { x: sideX, y: top + padHeight + 2 * gap, width: side, height: toolsHeight, columns: 2 },
    )
  }

  const stacked = portrait(9)
  let beside = landscape()
  if (height < 500) {
    const compact = sidePad()
    if (compact.cell * 0.9 > beside.cell) beside = compact
  }
  // Compared with one row of numbers, so that a second row never turns a portrait screen into landscape.
  if (stacked.cell < beside.cell) return beside
  const { numbers } = stacked
  const narrow = (numbers.width - 8 * numbersGap(numbers, gap)) / 9 < 44
  return narrow ? portrait(5) : stacked
}
