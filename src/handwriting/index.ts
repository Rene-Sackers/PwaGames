// Offline handwriting interpretation for one cell: tap, scratch-out or a digit 1..9.
import { classify, dense, relu, type Layer } from './cnn'
import { SCRIBBLE_LAYERS } from './model'
import { rasterise } from './raster'
import { scribbleFeatures } from './scribble'
import type { HandwrittenDigit, InkContext, InkResult, InterpretInk, Stroke } from './types'

export type * from './types'

// Lengths are fractions of the cell size.
const TAP_EXTENT = 0.12
const TAP_EXTENT_MIN_PX = 6
const TAP_MAX_MS = 600
const SPECK_EXTENT = 0.06
const MIN_DIGIT_EXTENT = 0.18
const MIN_SCRIBBLE_EXTENT = 0.25
const MIN_SCRIBBLE_PATH = 0.22 // feature 0: path length / diagonal / 10
const SCRIBBLE_THRESHOLD = 0.95
const MIN_CONFIDENCE = 0.7

/** Longest side of the bounding box. */
function extent(strokes: readonly Stroke[]): number {
  const xs = strokes.flatMap((s) => s.map((p) => p.x))
  const ys = strokes.flatMap((s) => s.map((p) => p.y))
  return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))
}

function duration(strokes: readonly Stroke[]): number {
  const ts = strokes.flatMap((s) => s.map((p) => p.t))
  return Math.max(...ts) - Math.min(...ts)
}

let scribbleLayers: Layer[] | undefined

function scribbleProbability(features: number[]): number {
  scribbleLayers ??= SCRIBBLE_LAYERS.map((l) => ({
    w: new Float32Array(l.w),
    b: new Float32Array(l.b),
  }))
  const hidden = relu(dense(new Float32Array(features), scribbleLayers[0]!))
  return 1 / (1 + Math.exp(-dense(hidden, scribbleLayers[1]!)[0]!))
}

/** Recognises a 28x28 image as produced by the rasteriser (or an MNIST image scaled to 0..1). */
export function recogniseImage(image: Float32Array): InkResult {
  const probabilities = classify(image)
  const ranking = Array.from(probabilities, (confidence, i) => ({
    digit: (i + 1) as HandwrittenDigit,
    confidence,
  })).sort((a, b) => b.confidence - a.confidence)
  const best = ranking[0]!
  if (best.confidence < MIN_CONFIDENCE) return { kind: 'unknown' }
  return { kind: 'digit', recognition: { ...best, ranking } }
}

export const interpretInk: InterpretInk = (input: readonly Stroke[], { cellSize }: InkContext) => {
  let strokes = input
    .map((s) => s.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y)))
    .filter((s) => s.length > 0)
  if (strokes.length === 0) return { kind: 'unknown' }

  const size = extent(strokes)
  if (size < Math.max(TAP_EXTENT_MIN_PX, TAP_EXTENT * cellSize)) {
    return { kind: duration(strokes) <= TAP_MAX_MS ? 'tap' : 'unknown' }
  }
  // A stray dot next to real ink would distort the bounding box.
  const real = strokes.filter((s) => extent([s]) >= SPECK_EXTENT * cellSize)
  if (real.length > 0) strokes = real

  if (size >= MIN_SCRIBBLE_EXTENT * cellSize) {
    const features = scribbleFeatures(strokes, cellSize)
    if (features[0]! >= MIN_SCRIBBLE_PATH && scribbleProbability(features) >= SCRIBBLE_THRESHOLD) {
      return { kind: 'scribble' }
    }
  }
  if (size < MIN_DIGIT_EXTENT * cellSize) return { kind: 'unknown' }
  return recogniseImage(rasterise(strokes))
}

