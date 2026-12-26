/** Vibration patterns in ms: on, off, on, ... */
const PATTERNS = {
  tick: 10,
  firm: 25,
  failure: [90, 60, 180],
  success: [30, 60, 30, 60, 70],
} as const

export type Haptic = keyof typeof PATTERNS

/** Does nothing on devices without vibration, which includes every iPhone and iPad. */
export function vibrate(haptic: Haptic): void {
  const pattern = PATTERNS[haptic]
  navigator.vibrate?.(typeof pattern === 'number' ? pattern : [...pattern])
}
