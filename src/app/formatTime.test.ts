import { expect, it } from 'vitest'
import { formatTime } from './formatTime'

it('formats playing time', () => {
  expect(formatTime(65_900)).toBe('1:05')
  expect(formatTime(3_600_000)).toBe('1:00:00')
})
