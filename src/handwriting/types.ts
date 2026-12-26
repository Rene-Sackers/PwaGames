/** A sampled pen position in CSS pixels. `t` is in milliseconds. */
export interface InkPoint {
  x: number
  y: number
  t: number
}

/** One pen-down to pen-up movement. */
export type Stroke = readonly InkPoint[]

export type HandwrittenDigit = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9

export interface DigitRecognition {
  digit: HandwrittenDigit
  /** 0..1, softmax probability of `digit`. */
  confidence: number
  /** All digits, best first. */
  ranking: readonly { digit: HandwrittenDigit; confidence: number }[]
}

/** What a finished piece of ink in one cell means. */
export type InkResult =
  | { kind: 'digit'; recognition: DigitRecognition }
  | { kind: 'scribble' }
  | { kind: 'tap' }
  | { kind: 'unknown' }

export interface InkContext {
  /** Side length of the square cell the ink was written in, in the same unit as the points. */
  cellSize: number
}

/** Implemented and exported by src/handwriting/index.ts. Synchronous, offline, no DOM needed. */
export type InterpretInk = (strokes: readonly Stroke[], context: InkContext) => InkResult
