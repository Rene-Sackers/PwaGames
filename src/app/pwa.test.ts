import { describe, expect, it, vi } from 'vitest'
import { shouldCheckForUpdate } from './pwa'

// The plugin's virtual module only exists in a Vite build.
vi.mock('virtual:pwa-register', () => ({ registerSW: vi.fn() }))

const hour = 60 * 60 * 1000
const due = { now: hour, lastCheck: 0, visible: true, online: true, pending: false }

describe('update check on resume', () => {
  it('checks when the last one was an hour ago', () => {
    expect(shouldCheckForUpdate(due)).toBe(true)
  })

  it.each([{ now: hour - 1 }, { visible: false }, { online: false }, { pending: true }])('skips with %o', (change) => {
    expect(shouldCheckForUpdate({ ...due, ...change })).toBe(false)
  })

  it('checks again after the clock was turned back', () => {
    expect(shouldCheckForUpdate({ ...due, now: 0, lastCheck: 5 * hour })).toBe(true)
  })
})
