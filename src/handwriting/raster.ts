// Turns pen strokes into the 28x28 image the classifier expects.
// Must stay equivalent to scripts/handwriting/raster.py.
import type { Stroke } from './types'

export const SIZE = 28
const BOX = 20
const RADIUS = 1.25

function draw(segments: number[], dx: number, dy: number): Float32Array {
  const img = new Float32Array(SIZE * SIZE)
  const reach = RADIUS + 0.5
  for (let i = 0; i < segments.length; i += 4) {
    const ax = segments[i]! + dx
    const ay = segments[i + 1]! + dy
    const vx = segments[i + 2]! + dx - ax
    const vy = segments[i + 3]! + dy - ay
    const len2 = vx * vx + vy * vy || 1
    const x0 = Math.max(0, Math.floor(Math.min(ax, ax + vx) - reach))
    const x1 = Math.min(SIZE - 1, Math.ceil(Math.max(ax, ax + vx) + reach))
    const y0 = Math.max(0, Math.floor(Math.min(ay, ay + vy) - reach))
    const y1 = Math.min(SIZE - 1, Math.ceil(Math.max(ay, ay + vy) + reach))
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const wx = x + 0.5 - ax
        const wy = y + 0.5 - ay
        const t = Math.min(1, Math.max(0, (wx * vx + wy * vy) / len2))
        const v = Math.min(1, reach - Math.hypot(wx - t * vx, wy - t * vy))
        if (v > img[y * SIZE + x]!) img[y * SIZE + x] = v
      }
    }
  }
  return img
}

/** Scales the ink to fit 20x20 and centres it by centre of mass. `strokes` must hold a point. */
export function rasterise(strokes: readonly Stroke[]): Float32Array {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const stroke of strokes) {
    for (const p of stroke) {
      minX = Math.min(minX, p.x)
      minY = Math.min(minY, p.y)
      maxX = Math.max(maxX, p.x)
      maxY = Math.max(maxY, p.y)
    }
  }
  const scale = BOX / Math.max(maxX - minX, maxY - minY, 1e-6)
  const midX = (minX + maxX) / 2
  const midY = (minY + maxY) / 2
  const segments: number[] = []
  for (const stroke of strokes) {
    for (let i = 0; i < Math.max(1, stroke.length - 1); i++) {
      const a = stroke[i]
      if (!a) continue
      const b = stroke[i + 1] ?? a
      segments.push(
        (a.x - midX) * scale + SIZE / 2,
        (a.y - midY) * scale + SIZE / 2,
        (b.x - midX) * scale + SIZE / 2,
        (b.y - midY) * scale + SIZE / 2,
      )
    }
  }
  const first = draw(segments, 0, 0)
  let mass = 0
  let sx = 0
  let sy = 0
  for (let i = 0; i < first.length; i++) {
    const v = first[i]!
    mass += v
    sx += v * ((i % SIZE) + 0.5)
    sy += v * (Math.floor(i / SIZE) + 0.5)
  }
  return draw(segments, SIZE / 2 - sx / mass, SIZE / 2 - sy / mass)
}
