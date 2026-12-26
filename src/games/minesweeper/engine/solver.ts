/**
 * Plays a board by logic alone. It reads only the numbers of opened cells and the total
 * mine count, and calls a cell safe or a mine only when no other layout is possible.
 */
import type { CellIndex, Grid } from '../types'
import { countMines, neighbours } from './grid'

/** Every layout of the frontier is only tried when it is this small. */
const ENUM_CELLS = 30
const ENUM_NODES = 20000

export interface SolveResult {
  /** All safe cells were opened. */
  solved: boolean
  /** 1 per opened cell. */
  opened: Uint8Array
  /** 1 per cell that must be a mine. */
  knownMines: Uint8Array
}

/** With `simple` it plays like a beginner: numbers only, without trying out layouts or counting the mines left. */
export function solve(grid: Grid, mines: readonly CellIndex[], start: CellIndex, simple = false): SolveResult {
  const isMine = new Uint8Array(grid.cols * grid.rows)
  for (const mine of mines) isMine[mine] = 1
  const solver = new Solver(grid, isMine, mines.length, start, simple)
  return { solved: solver.run(), opened: solver.opened, knownMines: solver.known }
}

interface Component {
  cells: CellIndex[]
  /** Per number of mines in the component: which cells were seen as mine (1) and as safe (2). */
  seen: (Uint8Array | undefined)[]
}

export class Solver {
  readonly size: number
  readonly around: CellIndex[][]
  readonly opened: Uint8Array
  readonly known: Uint8Array
  /** Work done, as a measure of time that does not depend on the machine. */
  steps = 0
  private readonly cols: number
  private readonly rows: number
  private counts: number[]
  private openCount = 0
  private knownCount = 0
  private readonly queue: CellIndex[] = []
  private readonly queued: Uint8Array
  private readonly mark: Int32Array
  private stamp = 0

  constructor(
    private readonly grid: Grid,
    /** 1 per mine. The caller may move mines between unknown cells and then call `recount`. */
    readonly isMine: Uint8Array,
    private readonly mineCount: number,
    start: CellIndex,
    private readonly simple = false,
  ) {
    this.cols = grid.cols
    this.rows = grid.rows
    this.size = grid.cols * grid.rows
    this.around = Array.from({ length: this.size }, (_, i) => neighbours(i, grid))
    this.opened = new Uint8Array(this.size)
    this.known = new Uint8Array(this.size)
    this.queued = new Uint8Array(this.size)
    this.mark = new Int32Array(this.size)
    this.counts = this.count()
    this.open(start)
  }

  private count(): number[] {
    const mines: CellIndex[] = []
    for (let i = 0; i < this.size; i++) if (this.isMine[i]) mines.push(i)
    return countMines(this.grid, mines)
  }

  /** Mines moved: what was opened or known still holds, but the numbers need another look. */
  recount(): void {
    this.counts = this.count()
    for (let i = 0; i < this.size; i++) {
      if (!this.opened[i]) continue
      this.push(i)
      if (this.counts[i] === 0) for (const next of this.around[i]) this.open(next)
    }
  }

  isUnknown(cell: CellIndex): boolean {
    return !this.opened[cell] && !this.known[cell]
  }

  /** Goes as far as logic reaches; true when every safe cell is open. */
  run(): boolean {
    const safe = this.size - this.mineCount
    while (this.openCount < safe) {
      const cell = this.queue.pop()
      if (cell !== undefined) {
        this.queued[cell] = 0
        this.look(cell)
      } else if (!this.useTotal()) {
        return false
      }
    }
    return true
  }

  private push(cell: CellIndex): void {
    if (this.queued[cell]) return
    this.queued[cell] = 1
    this.queue.push(cell)
  }

  private open(cell: CellIndex): void {
    if (this.opened[cell]) return
    if (this.isMine[cell]) throw new Error('solver opened a mine')
    this.opened[cell] = 1
    this.openCount++
    this.push(cell)
    for (const next of this.around[cell]) if (this.opened[next]) this.push(next)
    if (this.counts[cell] === 0) for (const next of this.around[cell]) this.open(next)
  }

  private flag(cell: CellIndex): void {
    if (this.known[cell]) return
    this.known[cell] = 1
    this.knownCount++
    for (const next of this.around[cell]) if (this.opened[next]) this.push(next)
  }

  private settle(cells: readonly CellIndex[], mine: boolean): void {
    for (const cell of cells) {
      if (mine) this.flag(cell)
      else this.open(cell)
    }
  }

  /** The unknown neighbours of an open cell, and the number of mines among them. */
  private constraint(cell: CellIndex): { cells: CellIndex[]; mines: number } {
    const cells: CellIndex[] = []
    let mines = this.counts[cell]
    for (const next of this.around[cell]) {
      if (this.known[next]) mines--
      else if (!this.opened[next]) cells.push(next)
    }
    return { cells, mines }
  }

  /** What an open number says, alone and together with each number that shares cells with it. */
  private look(cell: CellIndex): void {
    this.steps++
    const a = this.constraint(cell)
    if (!a.cells.length) return
    if (a.mines === 0 || a.mines === a.cells.length) return this.settle(a.cells, a.mines > 0)

    const col = cell % this.cols
    const row = (cell - col) / this.cols
    const { mark } = this
    for (let r = Math.max(0, row - 2); r <= Math.min(this.rows - 1, row + 2); r++) {
      for (let c = Math.max(0, col - 2); c <= Math.min(this.cols - 1, col + 2); c++) {
        const other = r * this.cols + c
        if (other === cell || !this.opened[other]) continue
        const b = this.constraint(other)
        if (!b.cells.length) continue
        this.steps++
        const inA = ++this.stamp
        for (const x of a.cells) mark[x] = inA
        const shared = b.cells.filter((x) => mark[x] === inA)
        if (!shared.length) continue
        const onlyA = a.cells.length - shared.length
        const onlyB = b.cells.length - shared.length
        // The fewest and most mines the shared cells can hold.
        const lo = Math.max(0, a.mines - onlyA, b.mines - onlyB)
        const hi = Math.min(shared.length, a.mines, b.mines)
        const sharedKnown = hi === 0 || lo === shared.length
        const aKnown = onlyA > 0 && (a.mines === lo || a.mines - hi === onlyA)
        const bKnown = onlyB > 0 && (b.mines === lo || b.mines - hi === onlyB)
        if (!sharedKnown && !aKnown && !bKnown) continue

        const inBoth = ++this.stamp
        for (const x of shared) mark[x] = inBoth
        const restA = a.cells.filter((x) => mark[x] !== inBoth)
        const restB = b.cells.filter((x) => mark[x] !== inBoth)
        if (sharedKnown) this.settle(shared, hi > 0)
        if (aKnown) this.settle(restA, a.mines !== lo)
        if (bKnown) this.settle(restB, b.mines !== lo)
        // Both constraints changed; look again instead of going on with stale ones.
        this.push(cell)
        return
      }
    }
  }

  /** Uses the total mine count, with every layout of a small frontier. True when it found something. */
  private useTotal(): boolean {
    const unknown: CellIndex[] = []
    for (let i = 0; i < this.size; i++) if (this.isUnknown(i)) unknown.push(i)
    const left = this.mineCount - this.knownCount
    this.steps += this.size >> 4
    if (left === 0 || left === unknown.length) {
      this.settle(unknown, left > 0)
      return unknown.length > 0
    }
    if (this.simple) return false

    const constraints: { cells: CellIndex[]; mines: number }[] = []
    const byCell = new Map<CellIndex, number[]>()
    for (let i = 0; i < this.size; i++) {
      if (!this.opened[i]) continue
      const constraint = this.constraint(i)
      if (!constraint.cells.length) continue
      for (const cell of constraint.cells) {
        const list = byCell.get(cell)
        if (list) list.push(constraints.length)
        else byCell.set(cell, [constraints.length])
        if (byCell.size > ENUM_CELLS) return false
      }
      constraints.push(constraint)
    }

    const components: Component[] = []
    const done = new Set<CellIndex>()
    for (const first of byCell.keys()) {
      if (done.has(first)) continue
      // Breadth first, so that constraints fill up early and cut off the search.
      const cells = [first]
      done.add(first)
      for (let i = 0; i < cells.length; i++) {
        for (const c of byCell.get(cells[i])!) {
          for (const next of constraints[c].cells) {
            if (!done.has(next)) {
              done.add(next)
              cells.push(next)
            }
          }
        }
      }
      components.push(this.enumerate(cells, constraints, byCell))
    }

    // Which totals the components before and after each one can add up to.
    const add = (sums: Set<number>, { seen }: Component) => {
      const next = new Set<number>()
      seen.forEach((s, k) => {
        if (s) for (const sum of sums) next.add(sum + k)
      })
      return next
    }
    const before = [new Set([0])]
    for (const component of components) before.push(add(before[before.length - 1], component))
    const after = [new Set([0])]
    for (let i = components.length - 1; i >= 0; i--) after.unshift(add(after[0], components[i]))

    const others = unknown.filter((cell) => !byCell.has(cell))
    /** Whether `n` mines outside these totals leaves a number that fits the other cells. */
    const fits = (n: number) => left - n >= 0 && left - n <= others.length

    const safe: CellIndex[] = []
    const mines: CellIndex[] = []
    components.forEach(({ cells, seen }, i) => {
      const state = new Uint8Array(cells.length)
      seen.forEach((s, k) => {
        if (!s) return
        const possible = [...before[i]].some((x) => [...after[i + 1]].some((y) => fits(k + x + y)))
        if (possible) for (let j = 0; j < cells.length; j++) state[j] |= s[j]
      })
      state.forEach((s, j) => {
        if (s === 1) mines.push(cells[j])
        else if (s === 2) safe.push(cells[j])
      })
    })
    if (others.length) {
      const outside = [...before[components.length]].filter(fits).map((sum) => left - sum)
      if (outside.every((n) => n === 0)) safe.push(...others)
      else if (outside.every((n) => n === others.length)) mines.push(...others)
    }
    this.settle(mines, true)
    this.settle(safe, false)
    return safe.length + mines.length > 0
  }

  private enumerate(
    cells: CellIndex[],
    constraints: readonly { cells: CellIndex[]; mines: number }[],
    byCell: ReadonlyMap<CellIndex, number[]>,
  ): Component {
    const need = constraints.map((c) => c.mines)
    const free = constraints.map((c) => c.cells.length)
    const value = new Uint8Array(cells.length)
    let seen: (Uint8Array | undefined)[] = []
    let nodes = 0
    const visit = (i: number, mines: number): void => {
      if (++nodes > ENUM_NODES) return
      if (i === cells.length) {
        const s = (seen[mines] ??= new Uint8Array(cells.length))
        for (let j = 0; j < cells.length; j++) s[j] |= value[j] ? 1 : 2
        return
      }
      const list = byCell.get(cells[i])!
      for (let v = 0; v <= 1; v++) {
        if (!list.every((c) => need[c] >= v && need[c] - v <= free[c] - 1)) continue
        value[i] = v
        for (const c of list) (need[c] -= v), free[c]--
        visit(i + 1, mines + v)
        for (const c of list) (need[c] += v), free[c]++
      }
    }
    visit(0, 0)
    this.steps += nodes >> 4
    // Given up: anything is possible, which proves nothing.
    if (nodes > ENUM_NODES) seen = Array.from({ length: cells.length + 1 }, () => new Uint8Array(cells.length).fill(3))
    return { cells, seen }
  }
}
