import { LEVELS } from '../types'
import type { CellIndex, Grid, Level, Openings, Puzzle, Turn } from '../types'
import { isSolved, neighbour, opposite, SIDES, turned } from './grid'

/** Stand-in: a random tree from the source, with its dead ends as destinations. */
export function generatePuzzle(level: Level, { cols, rows }: Grid, random: () => number = Math.random): Puzzle {
  const { destinations: density } = LEVELS.find((l) => l.id === level)!
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)]
  for (;;) {
    const tiles = new Array<Openings>(cols * rows).fill(0)
    const source = Math.floor(random() * tiles.length)
    const used: CellIndex[] = [source]
    for (let tries = 0; tries < tiles.length * 20; tries++) {
      const cell = pick(used)
      const side = pick(SIDES)
      const next = neighbour(cell, side, { cols, rows })
      if (next === null || tiles[next] || next === source || (tiles[cell] | side) === 15) continue
      tiles[cell] |= side
      tiles[next] = opposite(side)
      used.push(next)
    }
    const ends = used.filter((c) => c !== source && SIDES.includes(tiles[c]))
    const count = Math.max(2, Math.round(tiles.length * density))
    if (ends.length < count) continue
    const destinations = ends.sort(() => random() - 0.5).slice(0, count).sort((a, b) => a - b)
    for (let cell = 0; cell < tiles.length; cell++) {
      for (let n = Math.floor(random() * 4); n > 0; n--) tiles[cell] = turned(tiles[cell], 1 as Turn)
    }
    const puzzle = { cols, rows, tiles, source, destinations }
    if (!isSolved(puzzle)) return puzzle
  }
}
