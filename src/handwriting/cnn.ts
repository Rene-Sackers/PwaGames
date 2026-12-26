// Plain-TypeScript inference for the digit CNN:
// three (3x3 conv, ReLU, 2x2 max pool) blocks, a ReLU dense layer and a linear layer.
import { LAYERS } from './model'

export interface Layer {
  w: Float32Array
  b: Float32Array
}

export function decodeLayer(q: { w: string; s: number; b: readonly number[] }): Layer {
  const bytes = atob(q.w)
  const w = new Float32Array(bytes.length)
  for (let i = 0; i < bytes.length; i++) w[i] = ((bytes.charCodeAt(i) << 24) >> 24) * q.s
  return { w, b: new Float32Array(q.b) }
}

/** Fully connected layer; weights are laid out [output][input]. */
export function dense(input: Float32Array, { w, b }: Layer): Float32Array {
  const out = new Float32Array(b.length)
  for (let o = 0; o < out.length; o++) {
    let sum = b[o]!
    const row = o * input.length
    for (let i = 0; i < input.length; i++) sum += w[row + i]! * input[i]!
    out[o] = sum
  }
  return out
}

export function relu(a: Float32Array): Float32Array {
  for (let i = 0; i < a.length; i++) if (a[i]! < 0) a[i] = 0
  return a
}

/** 3x3 convolution with zero padding. Images are [channel][y][x], weights [out][in][3][3]. */
function conv(input: Float32Array, size: number, { w, b }: Layer): Float32Array {
  const area = size * size
  const inCh = input.length / area
  const out = new Float32Array(b.length * area)
  let k = 0
  for (let o = 0; o < b.length; o++) {
    const base = o * area
    out.fill(b[o]!, base, base + area)
    for (let c = 0; c < inCh; c++) {
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const weight = w[k++]!
          for (let y = Math.max(0, -ky); y < size - Math.max(0, ky); y++) {
            const dst = base + y * size
            const src = c * area + (y + ky) * size + kx
            for (let x = Math.max(0, -kx); x < size - Math.max(0, kx); x++) {
              out[dst + x]! += weight * input[src + x]!
            }
          }
        }
      }
    }
  }
  return out
}

function pool(input: Float32Array, size: number): Float32Array {
  const half = size >> 1
  const channels = input.length / (size * size)
  const out = new Float32Array(channels * half * half)
  for (let c = 0; c < channels; c++) {
    for (let y = 0; y < half; y++) {
      for (let x = 0; x < half; x++) {
        const i = c * size * size + 2 * y * size + 2 * x
        out[c * half * half + y * half + x] = Math.max(
          input[i]!,
          input[i + 1]!,
          input[i + size]!,
          input[i + size + 1]!,
        )
      }
    }
  }
  return out
}

let layers: Layer[] | undefined

/** Probabilities of the digits 1..9 for a 28x28 image with values 0..1. */
export function classify(image: Float32Array): Float32Array {
  layers ??= LAYERS.map(decodeLayer)
  let x = image
  let size = 28
  for (let i = 0; i < 3; i++) {
    x = pool(relu(conv(x, size, layers[i]!)), size)
    size >>= 1
  }
  const logits = dense(relu(dense(x, layers[3]!)), layers[4]!)
  const max = Math.max(...logits)
  const exp = logits.map((v) => Math.exp(v - max))
  const total = exp.reduce((a, v) => a + v, 0)
  return exp.map((v) => v / total)
}
