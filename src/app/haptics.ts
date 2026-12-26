/** Vibration patterns in ms: on, off, on, ... Many phone motors barely start in less than about 30 ms. */
const PATTERNS = {
  tick: 35,
  firm: 70,
  failure: [90, 60, 180],
  success: [30, 60, 30, 60, 70],
} as const

export type Haptic = keyof typeof PATTERNS

/**
 * Does nothing on devices without vibration, which includes every iPhone and iPad, and in Chrome when
 * the ringer is silent. Browsers also refuse it until the page has been tapped once.
 */
export function vibrate(haptic: Haptic): void {
  const pattern = PATTERNS[haptic]
  navigator.vibrate?.(typeof pattern === 'number' ? pattern : [...pattern])
}
