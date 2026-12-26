// stdin: JSON [{strokes: [[[x, y], ...], ...], cell}], stdout: JSON feature vectors.
// Needs Node >= 22.6 (type stripping).
import { readFileSync } from 'node:fs'
import { scribbleFeatures } from '../../src/handwriting/scribble.ts'

const samples = JSON.parse(readFileSync(0, 'utf8'))
const features = samples.map(({ strokes, cell }) =>
  scribbleFeatures(
    strokes.map((s) => s.map(([x, y]) => ({ x, y, t: 0 }))),
    cell,
  ),
)
process.stdout.write(JSON.stringify(features))
