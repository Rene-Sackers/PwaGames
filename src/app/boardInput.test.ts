import { describe, expect, it } from 'vitest'
import { releaseKind } from './boardInput'

describe('releaseKind', () => {
  const release = (pointerType: string, moved: number, held = false) => ({ pointerType, moved, held })

  it('lets a finger tap but not drag', () => {
    expect(releaseKind(release('touch', 0.2), true)).toBe('tap')
    expect(releaseKind(release('touch', 0.8), true)).toBeNull()
  })

  it('takes a longer pen movement as a stroke, if enabled', () => {
    expect(releaseKind(release('pen', 0.45), true)).toBe('stroke')
    expect(releaseKind(release('pen', 0.3), true)).toBe('tap')
    expect(releaseKind(release('pen', 0.45), false)).toBe('tap')
    expect(releaseKind(release('pen', 2), false)).toBeNull()
  })

  it('does nothing after a long press', () => {
    expect(releaseKind(release('touch', 0, true), true)).toBeNull()
    expect(releaseKind(release('pen', 0.5, true), true)).toBeNull()
  })
})
