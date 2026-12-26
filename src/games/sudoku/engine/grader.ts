import { BOXES, CELLS, COLS, PEERS, ROWS, UNITS, boxOf, colOf, rowOf } from './grid'
import { ALL_CANDIDATES, bitCount, lowestDigit } from './solver'
import type { CellValue, Difficulty, Digit } from '../types'

/** Ordered from easiest to hardest. */
export const TECHNIQUES = [
  'hidden-single',
  'naked-single',
  'locked-candidates',
  'naked-pair',
  'hidden-pair',
  'naked-triple',
  'hidden-triple',
  'x-wing',
  'xy-wing',
  'swordfish',
] as const

export type Technique = (typeof TECHNIQUES)[number]

export interface Grade {
  /** False when these techniques are not enough (or the puzzle has no unique solution). */
  solved: boolean
  hardest: Technique | null
  score: number
  /** Null when the puzzle fits none of the levels. */
  difficulty: Difficulty | null
}

const SCORES: Record<Technique, number> = {
  'hidden-single': 1,
  'naked-single': 2,
  'locked-candidates': 10,
  'naked-pair': 15,
  'hidden-pair': 20,
  'naked-triple': 25,
  'hidden-triple': 35,
  'x-wing': 60,
  'xy-wing': 70,
  swordfish: 90,
}

interface Board {
  values: number[]
  /** Candidate mask per cell, 0 once the cell is filled. */
  cands: number[]
}

/** All singles available at one moment. */
interface Wave {
  empties: number
  openings: number
  /** Hidden singles in a box, or the last empty cell of a unit. */
  easy: number
}

function place(board: Board, cell: number, digit: number): void {
  board.values[cell] = digit
  board.cands[cell] = 0
  for (const peer of PEERS[cell]) board.cands[peer] &= ~(1 << digit)
}

function eliminate(board: Board, cells: readonly number[], mask: number, except: readonly number[] = []): boolean {
  let changed = false
  for (const cell of cells) {
    if (board.cands[cell] & mask && !except.includes(cell)) {
      board.cands[cell] &= ~mask
      changed = true
    }
  }
  return changed
}

/** Bit i set when the i-th cell of the unit can hold the digit. */
function positions(board: Board, unit: readonly number[], digit: number): number {
  let mask = 0
  for (let i = 0; i < 9; i++) if (board.cands[unit[i]] & (1 << digit)) mask |= 1 << i
  return mask
}

function combinations<T>(items: readonly T[], size: number): T[][] {
  if (size === 0) return [[]]
  const result: T[][] = []
  for (let i = 0; i <= items.length - size; i++) {
    for (const rest of combinations(items.slice(i + 1), size - 1)) result.push([items[i], ...rest])
  }
  return result
}

/**
 * Places every single that is visible right now. Working in whole waves keeps the
 * measurements independent of cell order, so symmetric puzzles grade the same.
 */
function singles(board: Board, used: Set<Technique>): { wave: Wave; score: number } | 'broken' | null {
  const found = new Map<number, { digit: number; hidden: boolean; easy: boolean }>()
  for (let u = 0; u < UNITS.length; u++) {
    const unit = UNITS[u]
    let once = 0
    let twice = 0
    let filled = 0
    let empties = 0
    for (const cell of unit) {
      const mask = board.cands[cell]
      twice |= once & mask
      once |= mask
      if (board.values[cell]) filled |= 1 << board.values[cell]
      else empties++
    }
    if ((once | filled) !== ALL_CANDIDATES) return 'broken'
    for (let only = once & ~twice; only; only &= only - 1) {
      const bit = only & -only
      const cell = unit.find((c) => board.cands[c] & bit)!
      const easy = u < BOXES.length || empties === 1
      const previous = found.get(cell)
      if (previous && previous.digit !== lowestDigit(bit)) return 'broken'
      found.set(cell, { digit: lowestDigit(bit), hidden: true, easy: easy || !!previous?.easy })
    }
  }
  const empties = board.values.filter((v) => !v).length
  for (const cell of CELLS) {
    const mask = board.cands[cell]
    if (!board.values[cell] && !mask) return 'broken'
    if (mask && !(mask & (mask - 1)) && !found.has(cell)) {
      found.set(cell, { digit: lowestDigit(mask), hidden: false, easy: false })
    }
  }
  if (found.size === 0) return null

  const wave: Wave = { empties, openings: found.size, easy: 0 }
  let score = 0
  for (const [cell, { digit, hidden, easy }] of found) {
    if (!(board.cands[cell] & (1 << digit))) return 'broken'
    place(board, cell, digit)
    const technique = hidden ? 'hidden-single' : 'naked-single'
    used.add(technique)
    score += SCORES[technique]
    if (easy) wave.easy++
  }
  return { wave, score }
}

function lockedCandidates(board: Board): boolean {
  for (let digit = 1; digit <= 9; digit++) {
    const bit = 1 << digit
    for (const unit of UNITS) {
      const cells = unit.filter((c) => board.cands[c] & bit)
      if (cells.length < 2 || cells.length > 3) continue
      for (const indexOf of [rowOf, colOf, boxOf]) {
        const n = indexOf(cells[0])
        if (!cells.every((c) => indexOf(c) === n)) continue
        const other = indexOf === rowOf ? ROWS[n] : indexOf === colOf ? COLS[n] : BOXES[n]
        if (other !== unit && eliminate(board, other, bit, cells)) return true
      }
    }
  }
  return false
}

function nakedSubset(board: Board, size: number): boolean {
  for (const unit of UNITS) {
    const open = unit.filter((c) => board.cands[c] && bitCount(board.cands[c]) <= size)
    for (const cells of combinations(open, size)) {
      const mask = cells.reduce((m, c) => m | board.cands[c], 0)
      if (bitCount(mask) === size && eliminate(board, unit, mask, cells)) return true
    }
  }
  return false
}

function hiddenSubset(board: Board, size: number): boolean {
  for (const unit of UNITS) {
    const where: { digit: number; at: number }[] = []
    for (let digit = 1; digit <= 9; digit++) {
      const at = positions(board, unit, digit)
      if (at && bitCount(at) <= size) where.push({ digit, at })
    }
    for (const group of combinations(where, size)) {
      const at = group.reduce((m, g) => m | g.at, 0)
      if (bitCount(at) !== size) continue
      const keep = group.reduce((m, g) => m | (1 << g.digit), 0)
      const cells = unit.filter((_, i) => at & (1 << i))
      if (eliminate(board, cells, ALL_CANDIDATES & ~keep)) return true
    }
  }
  return false
}

/** X-wing (size 2) and swordfish (size 3). */
function fish(board: Board, size: number): boolean {
  for (let digit = 1; digit <= 9; digit++) {
    for (const [bases, covers] of [
      [ROWS, COLS],
      [COLS, ROWS],
    ]) {
      const lines: { line: readonly number[]; at: number }[] = []
      for (const line of bases) {
        const at = positions(board, line, digit)
        const n = bitCount(at)
        if (n >= 2 && n <= size) lines.push({ line, at })
      }
      for (const group of combinations(lines, size)) {
        const at = group.reduce((m, g) => m | g.at, 0)
        if (bitCount(at) !== size) continue
        const base = group.flatMap((g) => g.line)
        let changed = false
        for (let i = 0; i < 9; i++) {
          if (at & (1 << i) && eliminate(board, covers[i], 1 << digit, base)) changed = true
        }
        if (changed) return true
      }
    }
  }
  return false
}

function xyWing(board: Board): boolean {
  const pair = (c: number) => bitCount(board.cands[c]) === 2
  for (const pivot of CELLS) {
    if (!pair(pivot)) continue
    const xy = board.cands[pivot]
    const wings = PEERS[pivot].filter((c) => pair(c) && bitCount(board.cands[c] & xy) === 1)
    for (const [a, b] of combinations(wings, 2)) {
      const z = board.cands[a] & ~xy
      if (z !== (board.cands[b] & ~xy) || (board.cands[a] & xy) === (board.cands[b] & xy)) continue
      const targets = PEERS[a].filter((c) => c !== pivot && PEERS[b].includes(c))
      if (eliminate(board, targets, z)) return true
    }
  }
  return false
}

const ADVANCED: readonly [Technique, (board: Board) => boolean][] = [
  ['locked-candidates', lockedCandidates],
  ['naked-pair', (b) => nakedSubset(b, 2)],
  ['hidden-pair', (b) => hiddenSubset(b, 2)],
  ['naked-triple', (b) => nakedSubset(b, 3)],
  ['hidden-triple', (b) => hiddenSubset(b, 3)],
  ['x-wing', (b) => fish(b, 2)],
  ['xy-wing', xyWing],
  ['swordfish', (b) => fish(b, 3)],
]

/** Waves this close to the end are trivially narrow and say nothing about difficulty. */
const ENDGAME = 10

function classify(givens: number, hardest: Technique, waves: readonly Wave[]): Difficulty | null {
  const rank = TECHNIQUES.indexOf(hardest)
  if (rank >= TECHNIQUES.indexOf('x-wing')) return 'expert'
  if (rank >= TECHNIQUES.indexOf('locked-candidates')) return 'hard'
  const middle = waves.filter((w) => w.empties >= ENDGAME)
  if (givens >= 36 && givens <= 42) {
    const easy = waves.reduce((n, w) => n + w.easy, 0)
    const all = waves.reduce((n, w) => n + w.openings, 0)
    return middle.every((w) => w.easy >= 3) && easy * 3 >= all * 2 ? 'easy' : null
  }
  if (givens >= 28 && givens <= 34) return middle.some((w) => w.openings <= 3) ? 'medium' : null
  return null
}

/** Solves the puzzle the way a person would, always using the simplest technique that helps. */
export function grade(givens: readonly (CellValue | number)[]): Grade {
  const board: Board = { values: new Array<number>(81).fill(0), cands: new Array<number>(81).fill(ALL_CANDIDATES) }
  const used = new Set<Technique>()
  const waves: Wave[] = []
  let score = 0
  let count = 0
  let broken = false

  for (const cell of CELLS) {
    const digit = givens[cell] as Digit | 0
    if (!digit) continue
    if (!(board.cands[cell] & (1 << digit))) broken = true
    place(board, cell, digit)
    count++
  }

  while (!broken && board.values.includes(0)) {
    const step = singles(board, used)
    if (step === 'broken') broken = true
    else if (step) {
      waves.push(step.wave)
      score += step.score
    } else {
      const next = ADVANCED.find(([, apply]) => apply(board))
      if (!next) break
      used.add(next[0])
      score += SCORES[next[0]]
    }
  }

  const solved = !broken && !board.values.includes(0)
  const hardest = [...TECHNIQUES].reverse().find((t) => used.has(t)) ?? null
  return { solved, hardest, score, difficulty: solved && hardest ? classify(count, hardest, waves) : null }
}
