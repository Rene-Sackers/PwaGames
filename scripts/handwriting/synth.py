"""Synthetic pen strokes: digit templates (European styles included) and scribbles.

Coordinates: x right, y down, digit height about 1. A variant is a list of strokes, a
stroke is a list of pieces (sharp corner between pieces), a piece is a list of points
that are joined by a smooth Catmull-Rom curve (two points make a straight line).
"""
import numpy as np


def arc(cx, cy, rx, ry, a0, a1, n=8):
    """Degrees; 0 = right, 90 = down (clockwise on screen)."""
    a = np.radians(np.linspace(a0, a1, n))
    return [(cx + rx * np.cos(t), cy + ry * np.sin(t)) for t in a]


def L(*points):
    """Polyline: every point is a sharp corner."""
    return [[points[i], points[i + 1]] for i in range(len(points) - 1)]


TEMPLATES = {
    1: [
        [L((.3, .02), (.3, 1))],
        [L((.1, .3), (.42, 0), (.42, 1))],
        [L((0, .55), (.45, 0), (.45, 1))],
        [L((0, .72), (.48, 0), (.46, 1))],
        [[[(.02, .55), (.2, .32), (.45, 0)], [(.45, 0), (.44, 1)]]],
        [L((.05, .4), (.42, 0), (.42, 1)), L((.18, 1), (.68, 1))],
        [L((0, .62), (.45, 0), (.45, 1)), L((.22, 1), (.7, .99))],
        [L((.1, .28), (.4, 0), (.4, 1), (.15, 1), (.65, 1))],
        # slanted writing with a wide flag
        [L((.02, .4), (.62, 0), (.36, 1))],
        [L((.0, .48), (.55, 0), (.25, 1))],
    ],
    2: [
        [[arc(.35, .28, .3, .28, 180, 390) + [(.3, .72), (.02, 1)], [(.02, 1), (.68, 1)]]],
        [[[(.08, .2), (.35, 0), (.62, .2), (.5, .5), (.02, 1)], [(.02, 1), (.66, .98)]]],
        [[arc(.33, .27, .3, .27, 190, 380) + [(.35, .7), (.12, .98), (.03, .9), (.12, .82), (.3, .9), (.66, 1)]]],
        [[[(.05, .25), (.3, .01), (.6, .12), (.55, .4), (.25, .75), (.02, 1), (.3, .93), (.68, .94)]]],
        [L((.05, .05), (.62, .05), (.05, 1), (.68, 1))],
    ],
    3: [
        [[arc(.32, .25, .29, .25, 200, 450), arc(.32, .74, .33, .26, 270, 520)]],
        [[[(.06, .1), (.35, 0), (.6, .2), (.45, .42), (.2, .5)], [(.2, .5), (.52, .55), (.66, .75), (.48, .96), (.04, .9)]]],
        [[[(.05, .02), (.62, .02)], [(.62, .02), (.25, .43)], [(.25, .43)] + arc(.3, .71, .33, .29, 285, 510)]],
        [[arc(.3, .24, .25, .24, 210, 430), arc(.3, .73, .3, .27, 290, 500)]],
    ],
    4: [
        # open, two strokes
        [L((.18, 0), (.02, .66), (.75, .66)), L((.55, .32), (.55, 1))],
        [L((.25, 0), (.03, .62), (.72, .6)), L((.6, 0), (.52, 1))],
        [[[(.3, .02), (.12, .4), (.04, .68)], [(.04, .68), (.74, .64)]], L((.56, .25), (.54, 1))],
        # closed, one stroke
        [L((.55, 1), (.55, 0), (.02, .68), (.75, .68))],
        [L((.52, 0), (.02, .7), (.72, .7)), L((.52, 0), (.52, 1))],
        [L((.55, 0), (.55, 1)), L((.55, 0), (.02, .66), (.74, .66))],
    ],
    5: [
        [L((.1, 0), (.07, .45)) + [[(.07, .45), (.4, .38), (.64, .58), (.6, .85), (.35, 1), (.03, .9)]], L((.1, 0), (.62, 0))],
        [L((.62, .02), (.1, .02), (.07, .45)) + [[(.07, .45), (.4, .38), (.65, .62), (.55, .92), (.3, 1), (.04, .9)]]],
        [[[(.6, 0), (.12, .03)], [(.12, .03), (.09, .42)], [(.09, .42)] + arc(.3, .68, .32, .31, 250, 500)]],
        [[[(.6, .03), (.15, 0), (.08, .4), (.45, .42), (.65, .68), (.45, .98), (.05, .92)]]],
    ],
    6: [
        [[[(.55, 0), (.25, .22), (.07, .55), (.07, .8)] + arc(.34, .75, .28, .25, 150, -170, 10)]],
        [[[(.6, .06), (.4, 0), (.15, .25), (.03, .65), (.15, .95), (.45, 1), (.62, .78), (.48, .55), (.22, .55), (.07, .72)]]],
        [[[(.45, 0), (.15, .45), (.04, .75)] + arc(.32, .74, .29, .25, 180, -150, 10)]],
        [[[(.5, 0), (.12, .5), (.1, .85), (.35, 1), (.58, .82), (.5, .6), (.3, .55), (.1, .68)]]],
    ],
    7: [
        [L((.02, .03), (.66, .02), (.22, 1))],
        [L((.02, .04), (.64, 0), (.25, 1)), L((.14, .52), (.6, .5))],
        [L((.03, .18), (.05, 0), (.66, .02), (.26, 1)), L((.12, .5), (.62, .48))],
        [L((.02, .2), (.05, .02), (.66, .02), (.24, 1))],
        [L((.02, .06), (.64, .02)) + [[(.64, .02), (.42, .35), (.28, .66), (.26, 1)]], L((.16, .53), (.64, .5))],
        [L((.0, .05), (.62, .05), (.3, 1)), L((.2, .48), (.68, .46))],
    ],
    8: [
        [[[(.55, .12), (.32, 0), (.09, .14), (.17, .36), (.35, .48), (.56, .64), (.6, .86), (.35, 1), (.08, .86), (.11, .64), (.35, .48), (.52, .35), (.6, .16), (.5, .06)]]],
        [[arc(.33, .25, .25, .24, -90, -450, 12), arc(.33, .74, .31, .26, 270, 630, 12)]],
        [[arc(.33, .25, .26, .25, 0, 360, 12)], [arc(.33, .75, .3, .25, -90, 270, 12)]],
        [[[(.6, .1), (.3, 0), (.08, .2), (.35, .47), (.62, .75), (.4, 1), (.1, .9), (.08, .7), (.35, .47), (.58, .22), (.6, .1)]]],
    ],
    9: [
        # straight tail
        [[arc(.33, .28, .29, .28, 0, -360, 12), [(.62, .28), (.62, .05)]], L((.62, .05), (.6, 1))],
        [[arc(.33, .28, .3, .28, -10, -350, 12) + [(.65, 0)], [(.65, 0), (.55, 1)]]],
        [[arc(.32, .27, .29, .27, 0, -360, 12), [(.61, .27), (.45, 1)]]],
        # curved tail
        [[arc(.33, .28, .29, .28, -10, -355, 12), [(.62, .23), (.62, .65), (.48, .95), (.22, 1), (.08, .9)]]],
        [[arc(.34, .27, .28, .27, 0, -360, 12), [(.62, .27), (.6, .7), (.4, 1), (.12, .94)]]],
    ],
}


def catmull(points, step=0.04):
    p = np.asarray(points, float)
    if len(p) == 2:
        n = max(2, int(np.linalg.norm(p[1] - p[0]) / step) + 1)
        return p[0] + (p[1] - p[0]) * np.linspace(0, 1, n)[:, None]
    ext = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = [p[:1]]
    for i in range(1, len(ext) - 2):
        a, b, c, d = ext[i - 1:i + 3]
        n = max(2, int(np.linalg.norm(c - b) / step) + 1)
        t = np.linspace(0, 1, n)[1:, None]
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2
                          + (3 * b - a - 3 * c + d) * t ** 3))
    return np.vstack(out)


def wobble(rng, s, amp):
    """Low-frequency hand tremor."""
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(s, axis=0), axis=1))])
    out = s.copy()
    for k in range(2):
        out[:, k] += amp * np.sin(d * rng.uniform(4, 18) + rng.uniform(0, 7))
    return out


def affine(rng, strokes, rot=15, shear=0.25, sx=(0.65, 1.35)):
    a = np.radians(rng.uniform(-rot, rot))
    R = np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]])
    M = R @ np.array([[rng.uniform(*sx), rng.uniform(-shear, shear)], [0, 1]])
    return [s @ M.T for s in strokes]


def render_variant(rng, variant, jitter=0.035, wob=0.01):
    strokes = []
    for stroke in variant:
        cache = {}  # pieces share their corner points after jitter
        pieces = []
        for piece in stroke:
            pts = []
            for q in piece:
                key = (round(q[0], 3), round(q[1], 3))
                if key not in cache:
                    cache[key] = np.array(q) + rng.normal(0, jitter, 2)
                pts.append(cache[key])
            pieces.append(catmull(pts))
        s = np.vstack(pieces)
        if len(variant) > 1:  # separate strokes rarely meet exactly
            s = s + rng.normal(0, jitter, 2)
        if rng.random() < 0.15:  # pen-down / pen-up hook
            end = s[-1] + rng.normal(0, 0.05, 2)
            s = np.vstack([s, end])
        strokes.append(wobble(rng, s, rng.uniform(0, wob)))
    return strokes


def digit(rng, d, templates=TEMPLATES, **kw):
    v = templates[d][rng.integers(len(templates[d]))]
    return affine(rng, render_variant(rng, v, **kw))


def scribble(rng, passes=None):
    """A scratch-out filling roughly a unit square."""
    kind = rng.choice(['zigzag', 'overlap', 'circle', 'lines'], p=[0.45, 0.2, 0.2, 0.15])
    passes = passes or int(rng.integers(3, 12))
    w = 1.0
    if kind == 'circle':
        turns = rng.uniform(2.6, 7)
        t = np.linspace(0, turns * 2 * np.pi, int(turns * 24))
        r = 0.5 * (1 + 0.2 * np.sin(t * rng.uniform(0.1, 0.9) + rng.uniform(0, 7))) * np.linspace(rng.uniform(0.5, 1.2), 1, len(t))
        drift = np.linspace(-0.5, 0.5, len(t))[:, None] * rng.uniform(-0.6, 0.6, 2)
        strokes = [np.c_[r * np.cos(t), r * np.sin(t) * rng.uniform(0.4, 1)] * rng.choice([1, -1]) + drift]
    else:
        height = rng.uniform(0.1, 1.0)
        if kind == 'overlap':  # back and forth over nearly the same line
            height = rng.uniform(0, 0.25)
            passes = max(passes, 4)
        ys = np.linspace(-height / 2, height / 2, passes + 1) + rng.normal(0, 0.04, passes + 1)
        xs = np.where(np.arange(passes + 1) % 2 == 0, -w / 2, w / 2) + rng.normal(0, 0.09, passes + 1)
        pts = np.c_[xs, ys]
        if kind == 'lines':  # separate strokes
            strokes = []
            for i in range(passes):
                a = pts[i].copy()
                b = np.array([pts[i + 1][0], a[1] + rng.normal(0, 0.1)])
                if rng.random() < 0.5:
                    a[0], b[0] = -w / 2 + rng.normal(0, .08), w / 2 + rng.normal(0, .08)
                strokes.append(catmull([a, b]))
        else:
            smooth = rng.random() < 0.3 and kind == 'zigzag'
            line = catmull(pts) if smooth else np.vstack([catmull([pts[i], pts[i + 1]]) for i in range(passes)])
            cut = len(line) // 2
            strokes = [line[:cut], line[cut:]] if rng.random() < 0.15 else [line]
    a = rng.uniform(0, 2 * np.pi)
    R = np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]])
    return [wobble(rng, s @ R.T, rng.uniform(0, 0.015)) for s in strokes]


def to_cell(rng, strokes, cell, size=None):
    """Place strokes in a cell of `cell` px; `size` = longest side relative to the cell."""
    size = size or rng.uniform(0.3, 1.1)
    allp = np.vstack(strokes)
    lo, hi = allp.min(0), allp.max(0)
    k = size * cell / max((hi - lo).max(), 1e-6)
    offset = cell / 2 + rng.normal(0, 0.06 * cell, 2)
    jitter = rng.uniform(0, 0.4)  # digitiser noise in px
    return [(s - (lo + hi) / 2) * k + offset + rng.normal(0, jitter, s.shape) for s in strokes]
