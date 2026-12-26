import { LEVELS } from '../types'
import type { CellIndex, Grid, Level, Openings, Puzzle } from '../types'
import { flow, neighbour, opposite, SIDES, turned } from './grid'

type Random = () => number

/** The share of the cells that the hidden network aims for. */
const MIN_COVER = 0.45
const MAX_COVER = 0.6
/** Chance that a branch goes straight on when it can. */
const STRAIGHT = 0.45
/** Chance of a decoy being a dead end: a few, or every dead end would be a destination. */
const DECOY_ENDS = 0.08
/** Branches tried per destination; the best one is kept. */
const CANDIDATES = 8
const ATTEMPTS = 20

const STRAIGHTS: readonly Openings[] = [5, 10]
const BENDS: readonly Openings[] = [3, 6, 12, 9]
const TEES: readonly Openings[] = [7, 14, 13, 11]

const below = (random: Random, n: number): number => Math.min(n - 1, Math.floor(random() * n))
const pick = <T>(random: Random, list: readonly T[]): T => list[below(random, list.length)]
const isEnd = (openings: Openings) => SIDES.includes(openings)

function distance(a: CellIndex, b: CellIndex, cols: number): number {
  return Math.abs((a % cols) - (b % cols)) + Math.abs(Math.floor(a / cols) - Math.floor(b / cols))
}

interface Step {
  cell: CellIndex
  side: Openings
}

/** A path from a network cell through unused cells, never crossing itself. */
function walk(tiles: readonly Openings[], grid: Grid, start: CellIndex, source: CellIndex, length: number, random: Random): Step[] {
  const path: Step[] = []
  const visited = new Set([start])
  let cell = start
  let heading = 0
  while (path.length < length) {
    const open: Step[] = []
    for (const side of SIDES) {
      const next = neighbour(cell, side, grid)
      if (next !== null && !tiles[next] && next !== source && !visited.has(next)) open.push({ cell: next, side })
    }
    if (!open.length) break
    const ahead = open.find((s) => s.side === heading)
    const turns = open.filter((s) => s !== ahead)
    const step = ahead && (!turns.length || random() < STRAIGHT) ? ahead : pick(random, turns)
    path.push(step)
    visited.add(step.cell)
    cell = step.cell
    heading = step.side
  }
  return path
}

interface Network {
  /** Solved openings, 0 outside the network. */
  tiles: Openings[]
  source: CellIndex
  destinations: CellIndex[]
  cells: CellIndex[]
}

/** A tree from the source with one branch per destination, so there are no more T-blocks than needed. */
function grow(grid: Grid, count: number, random: Random): Network | null {
  const size = grid.cols * grid.rows
  const tiles = new Array<Openings>(size).fill(0)
  const source = below(random, size)
  const cells = [source]
  const destinations: CellIndex[] = []
  const target = size * (MIN_COVER + (MAX_COVER - MIN_COVER) * random())
  while (destinations.length < count) {
    // A destination cannot carry a branch, and a fourth opening would make a cross.
    const starts = cells.filter((c) => {
      if (destinations.includes(c) || TEES.includes(tiles[c])) return false
      return SIDES.some((side) => {
        const next = neighbour(c, side, grid)
        return next !== null && !tiles[next] && next !== source
      })
    })
    if (!starts.length) return null
    const length = Math.max(2, Math.round(((target - cells.length) / (count - destinations.length)) * (0.6 + 0.8 * random())))
    let best: { start: CellIndex; path: Step[] } | null = null
    let bestScore = -Infinity
    for (let i = 0; i < CANDIDATES; i++) {
      const start = pick(random, starts)
      const path = walk(tiles, grid, start, source, length, random)
      if (!path.length) continue
      const end = path[path.length - 1].cell
      const fromSource = distance(end, source, grid.cols)
      if (fromSource < 2) continue
      // Spread the destinations out.
      const room = destinations.reduce((min, d) => Math.min(min, distance(end, d, grid.cols)), fromSource)
      const score = 2 * Math.min(room, 4) - Math.abs(length - path.length) + random()
      if (score > bestScore) [best, bestScore] = [{ start, path }, score]
    }
    if (!best) return null
    let from = best.start
    for (const { cell, side } of best.path) {
      tiles[from] |= side
      tiles[cell] = opposite(side)
      cells.push(cell)
      from = cell
    }
    destinations.push(from)
  }
  return { tiles, source, destinations, cells }
}

/** Two destinations along the top row, should growing ever fail. */
function plainNetwork({ cols, rows }: Grid): Network {
  const tiles = new Array<Openings>(cols * rows).fill(0)
  const end = Math.min(cols, 5) - 1
  const source = end >> 1
  for (let c = 0; c <= end; c++) tiles[c] = c === 0 ? 2 : c === end ? 8 : 10
  return { tiles, source, destinations: [0, end], cells: Array.from({ length: end + 1 }, (_, c) => c) }
}

/** Fills cells outside the network with pipes mixed like those inside it, and leaves `gaps` of all cells empty. */
function addDecoys({ tiles, source, cells }: Network, gaps: number, random: Random): Openings[] {
  const inside = cells.filter((c) => c !== source && !isEnd(tiles[c])).map((c) => tiles[c])
  const free: CellIndex[] = []
  for (let cell = 0; cell < tiles.length; cell++) if (!tiles[cell] && cell !== source) free.push(cell)
  for (let i = free.length - 1; i > 0; i--) {
    const j = below(random, i + 1)
    ;[free[i], free[j]] = [free[j], free[i]]
  }
  const solution = tiles.slice()
  for (const cell of free.slice(Math.round(tiles.length * gaps))) {
    if (!inside.length || random() < DECOY_ENDS) {
      solution[cell] = pick(random, SIDES)
      continue
    }
    const like = pick(random, inside)
    solution[cell] = pick(random, STRAIGHTS.includes(like) ? STRAIGHTS : BENDS.includes(like) ? BENDS : TEES)
  }
  return solution
}

/** Turns every block at random, and leaves no destination with water. */
function scramble(puzzle: Puzzle, random: Random): Openings[] {
  let tiles: Openings[] = []
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    tiles = puzzle.tiles.map((openings) => {
      for (let n = below(random, 4); n > 0; n--) openings = turned(openings, 1)
      return openings
    })
    const wet = flow({ ...puzzle, tiles })
    if (!puzzle.destinations.some((d) => wet.has(d))) return tiles
  }
  // No pipe is a cross, so each neighbour can turn a closed side to the source.
  for (const side of SIDES) {
    const next = neighbour(puzzle.source, side, puzzle)
    if (next === null) continue
    for (let n = 0; n < 3 && tiles[next] & opposite(side); n++) tiles[next] = turned(tiles[next], 1)
  }
  return tiles
}

export interface Generated {
  puzzle: Puzzle
  /** Openings per cell with the hidden solution in place. */
  solution: readonly Openings[]
  /** The cells of the hidden network; all others are decoys or empty. */
  network: readonly CellIndex[]
}

/** generatePuzzle with its answer, for tests. */
export function buildPuzzle(level: Level, { cols, rows }: Grid, random: Random = Math.random): Generated {
  const info = LEVELS.find((l) => l.id === level)!
  const grid = { cols, rows }
  const count = Math.max(2, Math.round(cols * rows * info.destinations))
  let network: Network | null = null
  // A crowded board can leave a branch without room: then ask for one destination less.
  for (let attempt = 0; attempt < ATTEMPTS && !network; attempt++) {
    network = grow(grid, Math.max(2, count - (attempt >> 2)), random)
  }
  network = network ?? plainNetwork(grid)
  const { source, cells } = network
  const destinations = network.destinations.slice().sort((a, b) => a - b)
  const solution = addDecoys(network, info.gaps, random)
  const tiles = scramble({ cols, rows, tiles: solution, source, destinations }, random)
  return { puzzle: { cols, rows, tiles, source, destinations }, solution, network: cells }
}

export function generatePuzzle(level: Level, grid: Grid, random: Random = Math.random): Puzzle {
  return buildPuzzle(level, grid, random).puzzle
}
