"""Stroke rasteriser. Must stay equivalent to src/handwriting/raster.ts."""
import numpy as np

SIZE, BOX = 28, 20.0
DEFAULT_RADIUS = 1.25
_c = np.arange(SIZE, dtype=np.float32) + 0.5
PX = np.tile(_c, SIZE)[:, None]
PY = np.repeat(_c, SIZE)[:, None]


def _draw(a, b, radius):
    d = b - a
    l2 = (d * d).sum(1)
    wx, wy = PX - a[:, 0], PY - a[:, 1]
    t = np.clip((wx * d[:, 0] + wy * d[:, 1]) / np.where(l2 > 0, l2, 1), 0, 1)
    dist = np.sqrt(((wx - t * d[:, 0]) ** 2 + (wy - t * d[:, 1]) ** 2).min(1))
    return np.clip(radius + 0.5 - dist, 0, 1)


def rasterise(strokes, radius=DEFAULT_RADIUS):
    """strokes: list of (n, 2) arrays. Returns float32 (784,) in 0..1."""
    allp = np.concatenate(strokes)
    lo, hi = allp.min(0), allp.max(0)
    scale = BOX / max(float((hi - lo).max()), 1e-6)
    mid = (lo + hi) / 2
    a, b = [], []
    for s in strokes:
        q = ((s - mid) * scale + SIZE / 2).astype(np.float32)
        if len(q) == 1:
            q = np.repeat(q, 2, 0)
        a.append(q[:-1])
        b.append(q[1:])
    a, b = np.concatenate(a), np.concatenate(b)
    img = _draw(a, b, radius)
    mass = img.sum()
    shift = np.array([SIZE / 2 - (img * PX[:, 0]).sum() / mass,
                      SIZE / 2 - (img * PY[:, 0]).sum() / mass], np.float32)
    return _draw(a + shift, b + shift, radius).astype(np.float32)
