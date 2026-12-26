"""Writes the test fixtures in src/handwriting/fixtures from a held-out seed.

HELDOUT holds hand-designed templates that training never sees. Run after train.py.
"""
import base64, json

import numpy as np

import synth
from synth import L, arc
from train import CACHE, ROOT, mnist

OUT = ROOT / 'src' / 'handwriting' / 'fixtures'

HELDOUT = {
    1: [[L((.04, .46), (.4, .02), (.42, 1))],
        [L((.12, .34), (.46, 0), (.4, 1)), L((.2, .98), (.62, 1))],
        [L((.2, 0), (.17, 1))]],
    2: [[[[(.06, .24), (.22, .03), (.5, .03), (.62, .24), (.46, .55), (.04, .97)], [(.04, .97), (.64, .93)]]]],
    3: [[[[(.08, .08), (.4, .01), (.58, .22), (.4, .44), (.24, .48)], [(.24, .48), (.5, .54), (.62, .76), (.42, .97), (.06, .93)]]]],
    4: [[L((.34, .03), (.05, .7), (.7, .7)), L((.52, .4), (.5, 1))],
        [L((.56, .98), (.57, .03), (.04, .64), (.72, .63))]],
    5: [[L((.13, .03), (.1, .47)) + [[(.1, .47), (.45, .42), (.62, .68), (.45, .96), (.07, .95)]], L((.14, .04), (.58, 0))]],
    6: [[[[(.52, .03), (.22, .28), (.08, .65), (.18, .95), (.46, .98), (.6, .75), (.44, .57), (.12, .68)]]]],
    7: [[L((.05, .06), (.6, .04), (.24, .98)), L((.14, .5), (.56, .52))],
        [L((.04, .04), (.63, .06), (.3, 1))],
        [L((.06, .22), (.08, .04), (.62, .03), (.28, 1)), L((.18, .54), (.6, .53))]],
    8: [[[[(.52, .15), (.3, .02), (.1, .2), (.3, .44), (.55, .6), (.6, .87), (.33, .99), (.1, .84), (.16, .62), (.42, .44), (.57, .22), (.45, .04)]]]],
    9: [[[[(.58, .14), (.35, 0), (.09, .14), (.07, .4), (.28, .52), (.58, .34)], [(.58, .34), (.6, .06)]], L((.6, .06), (.56, 1))],
        [[[(.6, .2), (.36, .01), (.1, .16), (.14, .46), (.4, .5), (.6, .24)], [(.6, .24), (.62, .7), (.44, .96), (.14, .93)]]]],
}


def timed(rng, strokes, cell):
    """Resample to pen speed and add timestamps: [[x, y, t], ...] per stroke."""
    rate = rng.uniform(60, 240)
    speed = cell * rng.uniform(1.5, 4)  # px per second
    step = max(speed / rate, cell / 30)
    t, out = 0.0, []
    for s in strokes:
        d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(s, axis=0), axis=1))])
        at = np.linspace(0, d[-1], max(3, int(d[-1] / step) + 1))
        x, y = np.interp(at, d, s[:, 0]), np.interp(at, d, s[:, 1])
        out.append([[round(float(a), 1), round(float(b), 1), int(t + 1000 * c / speed)]
                    for a, b, c in zip(x, y, at)])
        t += 1000 * d[-1] / speed + 200
    return out


def digits(rng, templates, per_digit):
    samples = []
    for d in range(1, 10):
        for _ in range(per_digit):
            cell = int(rng.integers(36, 111))
            strokes = synth.to_cell(rng, synth.digit(rng, d, templates), cell, rng.uniform(0.35, 1.05))
            samples.append({'d': d, 'cell': cell, 's': timed(rng, strokes, cell)})
    return samples


def dump(name, value):
    (OUT / name).write_text(json.dumps(value, separators=(',', ':')) + '\n')


def main():
    OUT.mkdir(exist_ok=True)
    rng = np.random.default_rng(424242)
    dump('synth.json', digits(rng, synth.TEMPLATES, 30))
    dump('heldout.json', digits(rng, HELDOUT, 20))
    scribbles = []
    for i in range(150):
        cell = int(rng.integers(36, 111))
        strokes = synth.to_cell(rng, synth.scribble(rng), cell, rng.uniform(0.45, 1.15))
        scribbles.append({'cell': cell, 's': timed(rng, strokes, cell)})
    dump('scribbles.json', scribbles)
    x, y = mnist('t10k')
    pick = rng.choice(len(y), 200, replace=False)
    parity = np.load(CACHE / 'parity.npz')
    b64 = lambda a: base64.b64encode(np.round(a * 255).astype(np.uint8).tobytes()).decode()
    dump('mnist.json', {
        'labels': [int(v) + 1 for v in y[pick]],
        'images': b64(x[pick]),
        'parity': {'images': b64(parity['x']), 'probabilities': np.round(parity['p'], 6).tolist()},
    })


if __name__ == '__main__':
    main()
