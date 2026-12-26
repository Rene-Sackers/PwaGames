import { describe, expect, it } from 'vitest'
import { classify } from './cnn'
import heldout from './fixtures/heldout.json'
import mnist from './fixtures/mnist.json'
import scribbles from './fixtures/scribbles.json'
import synth from './fixtures/synth.json'
import { interpretInk, recogniseImage } from './index'
import type { InkResult, Stroke } from './types'

interface Sample {
  d?: number
  cell: number
  s: number[][][]
}

const toStrokes = (s: number[][][]): Stroke[] =>
  s.map((stroke) => stroke.map(([x, y, t]) => ({ x: x!, y: y!, t: t! })))

const run = (sample: Sample) => interpretInk(toStrokes(sample.s), { cellSize: sample.cell })

/** A polyline given in fractions of the cell, sampled densely like a pen would. */
function draw(cell: number, ...lines: [number, number][][]): Stroke[] {
  let t = 0
  return lines.map((line) =>
    line.slice(1).flatMap(([x, y], i) => {
      const [ax, ay] = line[i]!
      return Array.from({ length: 16 }, (_, k) => ({
        x: (ax + ((x - ax) * k) / 15) * cell,
        y: (ay + ((y - ay) * k) / 15) * cell,
        t: (t += 8),
      }))
    }),
  )
}

const kind = (strokes: Stroke[], cellSize = 80) => interpretInk(strokes, { cellSize }).kind
const digitOf = (r: InkResult) => (r.kind === 'digit' ? r.recognition.digit : r.kind)

function decodeImages(base64: string): Float32Array[] {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
  return Array.from({ length: bytes.length / 784 }, (_, i) =>
    Float32Array.from(bytes.subarray(i * 784, (i + 1) * 784), (v) => v / 255),
  )
}

/** Shares of correct, wrong-digit and scribble results. */
function score(samples: Sample[]) {
  let right = 0
  let wrong = 0
  let scribble = 0
  for (const sample of samples) {
    const result = run(sample)
    if (result.kind === 'scribble') scribble++
    else if (digitOf(result) === sample.d) right++
    else if (result.kind === 'digit') wrong++
  }
  return { right: right / samples.length, wrong: wrong / samples.length, scribble }
}

describe('digit recognition', () => {
  it('matches the Python inference', () => {
    decodeImages(mnist.parity.images).forEach((image, i) => {
      const expected = mnist.parity.probabilities[i]!
      classify(image).forEach((p, d) => expect(p).toBeCloseTo(expected[d]!, 4))
    })
  })

  it('reads MNIST digits', () => {
    const images = decodeImages(mnist.images)
    const right = images.filter((image, i) => digitOf(recogniseImage(image)) === mnist.labels[i])
    expect(right.length / images.length).toBeGreaterThan(0.95)
  })

  it.each([
    ['training templates with a held-out seed', synth],
    ['templates never used in training', heldout],
  ] as [string, Sample[]][])('reads strokes from %s', (_, samples) => {
    const result = score(samples)
    expect(result.right).toBeGreaterThan(0.93)
    expect(result.wrong).toBeLessThan(0.03)
    expect(result.scribble).toBe(0)
  })

  it('does not confuse 1 and 7', () => {
    for (const d of [1, 7]) {
      const samples = ([...synth, ...heldout] as Sample[]).filter((s) => s.d === d)
      const other = samples.filter((s) => digitOf(run(s)) === 8 - d)
      expect(other.length / samples.length).toBeLessThan(0.04)
    }
  })

  it('reads a small vertical 1 and a flagged 1 as 1', () => {
    for (const cell of [36, 60, 110]) {
      const small = draw(cell, [[0.5, 0.35], [0.5, 0.65]])
      expect(digitOf(interpretInk(small, { cellSize: cell }))).toBe(1)
    }
    expect(digitOf(interpretInk(draw(80, [[0.3, 0.55], [0.58, 0.18], [0.57, 0.85]]), { cellSize: 80 }))).toBe(1)
  })
})

describe('scribbles', () => {
  it('detects random scratch-outs', () => {
    const found = (scribbles as Sample[]).filter((s) => run(s).kind === 'scribble')
    expect(found.length / scribbles.length).toBeGreaterThan(0.93)
  })

  it.each([0, 30, 90, 135])('detects a zigzag at %i degrees', (degrees) => {
    const a = (degrees * Math.PI) / 180
    const points = Array.from({ length: 8 }, (_, i): [number, number] => {
      const u = i % 2 ? 0.32 : -0.32
      const v = (i - 3.5) * 0.06
      return [0.5 + u * Math.cos(a) - v * Math.sin(a), 0.5 + u * Math.sin(a) + v * Math.cos(a)]
    })
    expect(kind(draw(80, points))).toBe('scribble')
  })

  it('detects a circular scrawl and separate strikes', () => {
    const spiral = Array.from({ length: 80 }, (_, i): [number, number] => {
      const a = i * 0.4
      const r = 0.2 + 0.1 * Math.sin(i / 9)
      return [0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a)]
    })
    expect(kind(draw(60, spiral))).toBe('scribble')
    const strikes = [0.3, 0.4, 0.5, 0.6, 0.7].map(
      (y): [number, number][] => [[0.2, y], [0.8, y + 0.03]],
    )
    expect(kind(draw(60, ...strikes))).toBe('scribble')
  })
})

describe('writing that looks busy', () => {
  it('keeps a digit that was gone over twice', () => {
    const samples = (synth as Sample[]).filter((s) => s.d !== 1 && s.d !== undefined)
    const erased = samples.filter((s) => {
      const strokes = toStrokes(s.s)
      const again = strokes.map((st) => st.map((p) => ({ x: p.x + 1, y: p.y + 1, t: p.t + 2000 })))
      return interpretInk([...strokes, ...again], { cellSize: s.cell }).kind === 'scribble'
    })
    expect(erased.length / samples.length).toBeLessThan(0.02)
  })
})

describe('taps', () => {
  it.each([36, 60, 110])('recognises a jittery tap in a %i px cell', (cellSize) => {
    const tap = [[0, 0], [1.5, 1], [0.5, 2.5], [2, 2]].map(([x, y], i) => ({
      x: cellSize / 2 + x!,
      y: cellSize / 2 + y!,
      t: i * 30,
    }))
    expect(kind([tap], cellSize)).toBe('tap')
    expect(kind([tap.slice(0, 1)], cellSize)).toBe('tap')
  })

  it('returns unknown for no ink', () => {
    expect(kind([])).toBe('unknown')
  })
})
