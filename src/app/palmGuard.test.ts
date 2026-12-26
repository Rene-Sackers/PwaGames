import { describe, expect, it } from 'vitest'
import { createPalmGuard } from './palmGuard'

function setup(writing = true) {
  const pen = { palm: false }
  return { pen, guard: createPalmGuard(() => pen.palm, writing) }
}

describe('palm guard', () => {
  it('lets an ordinary finger tap through', () => {
    const { guard } = setup()
    guard.down(1, 'touch')
    guard.up(1, 'touch')
    expect(guard.blocksClick(1)).toBe(false)
  })

  it('blocks a touch that started or ended while the pen was busy', () => {
    const { pen, guard } = setup()
    pen.palm = true
    guard.down(1, 'touch')
    pen.palm = false
    guard.up(1, 'touch')
    expect(guard.blocksClick(1)).toBe(true)

    guard.down(2, 'touch')
    pen.palm = true
    guard.up(2, 'touch')
    expect(guard.blocksClick(1)).toBe(true)
  })

  it('blocks a resting finger if the pen was used meanwhile, however long ago', () => {
    const { guard } = setup()
    guard.down(1, 'touch')
    guard.down(2, 'pen')
    guard.up(2, 'pen')
    expect(guard.blocksClick(1)).toBe(false) // the pen's own click
    guard.up(1, 'touch')
    expect(guard.palmLifted()).toBe(true)
    expect(guard.blocksClick(1)).toBe(true)
  })

  it('tracks each finger separately', () => {
    const { guard } = setup()
    guard.down(1, 'touch')
    guard.down(2, 'pen')
    guard.up(2, 'pen')
    guard.down(3, 'touch')
    guard.up(3, 'touch')
    expect(guard.blocksClick(1)).toBe(false)
    guard.up(1, 'touch')
    expect(guard.blocksClick(1)).toBe(true)
  })

  it('never blocks keyboard, pen or mouse clicks, and leaves no stale verdict', () => {
    const { pen, guard } = setup()
    pen.palm = true
    guard.down(1, 'touch')
    guard.up(1, 'touch')
    expect(guard.blocksClick(0)).toBe(false)
    // No click followed the palm.
    for (const type of ['pen', 'mouse', 'touch']) {
      guard.down(1, 'touch')
      guard.up(1, 'touch')
      pen.palm = false
      guard.down(2, type)
      guard.up(2, type)
      expect(guard.blocksClick(1)).toBe(false)
      pen.palm = true
    }
  })

  it('forgets a cancelled touch', () => {
    const { pen, guard } = setup()
    pen.palm = true
    guard.down(1, 'touch')
    guard.cancel(1)
    pen.palm = false
    guard.up(1, 'touch')
    expect(guard.blocksClick(1)).toBe(false)
  })

  it('treats the pen as a finger when writing is off', () => {
    const { guard } = setup(false)
    guard.down(1, 'touch')
    guard.down(2, 'pen')
    guard.up(2, 'pen')
    guard.up(1, 'touch')
    expect(guard.blocksClick(1)).toBe(false)
  })
})
