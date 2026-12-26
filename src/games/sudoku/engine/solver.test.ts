import { describe, expect, it } from 'vitest'
import { UNITS, parseGrid } from './grid'
import { countSolutions, solve } from './solver'
import { testRng } from './testing'

const empty = new Array<number>(81).fill(0)

describe('solver', () => {
  it('fills a valid grid, randomised by the rng', () => {
    const a = solve(empty, testRng(1))!
    for (const unit of UNITS) expect(new Set(unit.map((c) => a[c])).size).toBe(9)
    expect(solve(empty, testRng(2))).not.toEqual(a)
  })

  it('counts solutions up to the limit', () => {
    expect(countSolutions(empty, 5)).toBe(5)
    const solution = solve(empty)!
    expect(countSolutions(solution)).toBe(1)
  })

  it('rejects contradictions', () => {
    const grid = parseGrid('55'.padEnd(81, '.'))
    expect(solve(grid)).toBeNull()
    expect(countSolutions(grid)).toBe(0)
  })
})
