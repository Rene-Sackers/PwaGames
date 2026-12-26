// Geometric features that tell scratching-out apart from writing. The same code produces
// the training data (scripts/handwriting/features.mjs), so keep it free of value imports.
import type { Stroke } from './types'

type Point = [number, number]

const AXES = 8
export const SCRIBBLE_FEATURES = 11

/** Points at a fixed spacing along the stroke, lightly smoothed to drop pen jitter. */
function resample(stroke: Stroke, step: number): Point[] {
  const first = stroke[0]
  if (!first) return []
  const out: Point[] = [[first.x, first.y]]
  let [px, py] = out[0]!
  for (const p of stroke) {
    let d = Math.hypot(p.x - px, p.y - py)
    while (d >= step) {
      px += ((p.x - px) / d) * step
      py += ((p.y - py) / d) * step
      out.push([px, py])
      d -= step
    }
  }
  const last = stroke[stroke.length - 1]!
  out.push([last.x, last.y])
  return out.map((p, i) => {
    const a = out[i - 1]
    const b = out[i + 1]
    return a && b ? [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4] : p
  })
}

/** Number of long one-way runs along one axis: every pass of a scratch adds one. */
function passes(values: number[], hysteresis: number, minSpan: number): number {
  let count = 0
  let start = values[0]!
  let extreme = start
  let direction = 0
  for (const v of values) {
    if (direction === 0) {
      if (Math.abs(v - start) > hysteresis) {
        direction = Math.sign(v - start)
        extreme = v
      }
    } else if ((v - extreme) * direction > 0) {
      extreme = v
    } else if ((extreme - v) * direction > hysteresis) {
      if (Math.abs(extreme - start) >= minSpan) count++
      start = extreme
      extreme = v
      direction = -direction
    }
  }
  if (Math.abs(extreme - start) >= minSpan) count++
  return count
}

function crosses(a: Point, b: Point, c: Point, d: Point): boolean {
  const side = (p: Point, q: Point, r: Point) =>
    (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) > 0
  return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b)
}

export function scribbleFeatures(strokes: readonly Stroke[], cellSize: number): number[] {
  const xs = strokes.flatMap((s) => s.map((p) => p.x))
  const ys = strokes.flatMap((s) => s.map((p) => p.y))
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  const width = Math.max(...xs) - minX
  const height = Math.max(...ys) - minY
  const diag = Math.hypot(width, height) || 1
  const lines = strokes.map((s) => resample(s, diag / 40)).filter((l) => l.length > 0)

  let length = 0
  let turning = 0
  const grid = new Set<number>()
  const segments: [Point, Point, number][] = []
  for (const line of lines) {
    let heading: number | undefined
    for (let i = 0; i < line.length; i++) {
      const [x, y] = line[i]!
      const col = Math.min(5, Math.floor(((x - minX) / (width || 1)) * 6))
      const row = Math.min(5, Math.floor(((y - minY) / (height || 1)) * 6))
      grid.add(row * 6 + col)
      const next = line[i + 1]
      if (!next) continue
      const d = Math.hypot(next[0] - x, next[1] - y)
      length += d
      segments.push([line[i]!, next, segments.length])
      if (d < diag / 200) continue
      const angle = Math.atan2(next[1] - y, next[0] - x)
      if (heading !== undefined) {
        turning += Math.abs(Math.atan2(Math.sin(angle - heading), Math.cos(angle - heading)))
      }
      heading = angle
    }
  }

  const counts: number[] = []
  for (let a = 0; a < AXES; a++) {
    const cos = Math.cos((a * Math.PI) / AXES)
    const sin = Math.sin((a * Math.PI) / AXES)
    const projected = lines.map((l) => l.map(([x, y]) => x * cos + y * sin))
    const all = projected.flat()
    // The floor stops the jitter of a thin line from counting across its width.
    const extent = Math.max(Math.max(...all) - Math.min(...all), 0.35 * diag)
    counts.push(projected.reduce((n, v) => n + passes(v, 0.2 * extent, 0.4 * extent), 0))
  }

  let crossings = 0
  for (let i = 0; i < segments.length && crossings < 100; i++) {
    for (let j = i + 2; j < segments.length; j++) {
      if (crosses(segments[i]![0], segments[i]![1], segments[j]![0], segments[j]![1])) crossings++
    }
  }

  // Places where the pen doubles back: the heading two samples on is nearly opposite.
  let reversals = 0
  for (const line of lines) {
    for (let i = 2; i < line.length - 2; i++) {
      const [a, b, c] = [line[i - 2]!, line[i]!, line[i + 2]!]
      const ux = b[0] - a[0]
      const uy = b[1] - a[1]
      const vx = c[0] - b[0]
      const vy = c[1] - b[1]
      if (ux * vx + uy * vy < -0.6 * Math.hypot(ux, uy) * Math.hypot(vx, vy)) {
        reversals++
        i += 3
      }
    }
  }

  const clamp = (v: number, max: number) => Math.min(v, max) / max
  return [
    clamp(length / diag, 10),
    clamp(Math.max(...counts), 12),
    clamp(Math.min(...counts), 8),
    clamp(counts.reduce((a, v) => a + v, 0) / AXES, 10),
    clamp(turning / (2 * Math.PI), 8),
    clamp(Math.log1p(crossings), 4),
    clamp(lines.length, 6),
    clamp(diag / cellSize, 1.5),
    clamp(grid.size, 36),
    Math.min(width, height) / (Math.max(width, height) || 1),
    clamp(reversals, 8),
  ]
}
