import type { CellIndex, Grid } from '../types'
import { neighbours } from './grid'
import { Solver } from './solver'

export interface GenerateOptions {
  /** Returns a number in [0, 1); defaults to Math.random. */
  rng?: () => number
  /** Solvable with the numbers alone, without trying out layouts or counting the mines left. */
  simple?: boolean
}

/** Solver steps before mines are given up to keep the guarantee. Counted, so a seed stays reproducible. */
const WORK_BUDGET = 400000
const MAX_REPAIRS = 2000

/** Mines (sorted) for a board that can be solved from `start` without guessing. */
export function generateMines(
  grid: Grid & { mineCount: number },
  start: CellIndex,
  options: GenerateOptions = {},
): CellIndex[] {
  const { rng = Math.random, simple } = options
  const free = new Set([start, ...neighbours(start, grid)])
  const allowed = Array.from({ length: grid.cols * grid.rows }, (_, i) => i).filter((i) => !free.has(i))
  const mineCount = Math.max(0, Math.min(grid.mineCount, allowed.length))

  const isMine = new Uint8Array(grid.cols * grid.rows)
  for (const cell of take(allowed, mineCount, rng)) isMine[cell] = 1
  let total = mineCount
  let solver = new Solver(grid, isMine, total, start, simple)
  let work = 0

  for (let repairs = 0; ; repairs++) {
    const before = solver.steps
    const solved = solver.run()
    work += solver.steps - before
    if (solved) {
      // Repairs change numbers that earlier deductions used, so only a fresh solve counts.
      const check = new Solver(grid, isMine, total, start, simple)
      const verified = check.run()
      work += check.steps
      if (verified) break
      solver = check
    }
    if (work < WORK_BUDGET && repairs < MAX_REPAIRS) {
      if (!repair(solver, allowed, rng)) solver = new Solver(grid, isMine, total, start, simple)
    } else {
      total -= thin(solver, rng)
      solver = new Solver(grid, isMine, total, start, simple)
    }
  }
  return allowed.filter((cell) => isMine[cell])
}

/** `n` random entries of `list`, or all of them when it is shorter. */
function take(list: readonly CellIndex[], n: number, rng: () => number): CellIndex[] {
  const pool = list.slice()
  const count = Math.min(n, pool.length)
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(rng() * (pool.length - i))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, count)
}

/** The unknown cells around a random number that the solver is stuck on. */
function stuckCells(solver: Solver, rng: () => number): CellIndex[] {
  const numbers: CellIndex[] = []
  for (let i = 0; i < solver.size; i++) {
    if (solver.opened[i] && solver.around[i].some((c) => solver.isUnknown(c))) numbers.push(i)
  }
  if (!numbers.length) return []
  return solver.around[numbers[Math.floor(rng() * numbers.length)]].filter((c) => solver.isUnknown(c))
}

/**
 * Makes one stuck number trivial by filling or emptying its unknown neighbours (as in Simon
 * Tatham's Mines). False when the solver's knowledge no longer holds and it has to start over.
 */
function repair(solver: Solver, allowed: readonly CellIndex[], rng: () => number): boolean {
  const { isMine } = solver
  const move = (from: readonly CellIndex[], to: readonly CellIndex[]) => {
    for (const cell of from) isMine[cell] = 0
    for (const cell of to) isMine[cell] = 1
  }

  const target = stuckCells(solver, rng)
  if (target.length) {
    const inTarget = new Set(target)
    const mines = target.filter((c) => isMine[c])
    const empty = target.filter((c) => !isMine[c])
    // Cells away from every number first: moving mines there leaves the frontier as it was.
    const far: CellIndex[] = []
    const near: CellIndex[] = []
    for (let i = 0; i < solver.size; i++) {
      if (!solver.isUnknown(i) || inTarget.has(i)) continue
      ;(solver.around[i].some((c) => solver.opened[c]) ? near : far).push(i)
    }
    const partners = (mine: number, n: number) => {
      const first = take(far.filter((c) => isMine[c] === mine), n, rng)
      return first.concat(take(near.filter((c) => isMine[c] === mine), n - first.length, rng))
    }
    // The cheaper of the two changes the board least.
    const clearFirst = mines.length < empty.length || (mines.length === empty.length && rng() < 0.5)
    for (const clear of [clearFirst, !clearFirst]) {
      const from = clear ? mines : empty
      const found = partners(clear ? 0 : 1, from.length)
      if (found.length < from.length) continue
      if (clear) move(from, found)
      else move(found, from)
      solver.recount()
      return true
    }
  }

  // Walled in by known mines, or no room among the unknown cells: move a mine anywhere.
  const walls = allowed.filter((c) => isMine[c] && solver.around[c].some((n) => solver.opened[n] || solver.isUnknown(n)))
  const from = take(target.some((c) => isMine[c]) ? target.filter((c) => isMine[c]) : walls, 1, rng)
  const to = take(allowed.filter((c) => !isMine[c] && !target.includes(c)), from.length, rng)
  move(from.slice(0, to.length), to)
  return false
}

/** Last resort: removes mines where the solver is stuck. Returns how many, always at least one. */
function thin(solver: Solver, rng: () => number): number {
  const { isMine } = solver
  let cells = stuckCells(solver, rng).filter((c) => isMine[c])
  if (!cells.length) {
    const unknown: CellIndex[] = []
    for (let i = 0; i < solver.size; i++) if (solver.isUnknown(i) && isMine[i]) unknown.push(i)
    cells = take(unknown, 1, rng)
  }
  for (const cell of cells) isMine[cell] = 0
  return cells.length
}
