import { describe, expect, it } from 'vitest'
import { pipePath } from './art'

const edges = ['50 0', '100 50', '50 100', '0 50']

describe('pipe path', () => {
  it('is empty without openings', () => expect(pipePath(0)).toBe(''))

  it('reaches exactly the open edges', () => {
    // Straight pipes are written with V and H.
    for (let openings = 1; openings < 15; openings++) {
      if (openings === 5 || openings === 10) continue
      const d = pipePath(openings)
      edges.forEach((edge, i) => expect(new RegExp(`(M|L| 0 0 0 )${edge}(?!\\d)`).test(d)).toBe(!!(openings & (1 << i))))
    }
  })
})
