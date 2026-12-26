"""Trains the digit CNN and the scribble classifier and writes src/handwriting/model.ts."""
import base64, gzip, json, pathlib, subprocess, sys, time
from functools import partial
from multiprocessing import Pool

import numpy as np

import raster
import synth

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[1]
CACHE = ROOT / 'scripts' / '.cache'
CHANNELS, HIDDEN = (12, 24, 32), 64
MODEL = ROOT / 'src' / 'handwriting' / 'model.ts'
MARKER = '/** Scribble classifier: hidden ReLU layer and one output logit. */'


def mnist(split):
    def read(name, offset):
        return np.frombuffer(gzip.open(CACHE / 'mnist' / f'{split}-{name}.gz').read(), np.uint8, offset=offset)
    y = read('labels-idx1-ubyte', 8)
    x = read('images-idx3-ubyte', 16).reshape(-1, 784)
    return (x[y > 0] / 255).astype(np.float32), y[y > 0] - 1


def synth_chunk(seed, n):
    rng = np.random.default_rng(seed)
    x, y = [], []
    for i in range(n):
        d = i % 9 + 1
        x.append(raster.rasterise(synth.digit(rng, d), rng.uniform(0.75, 1.75)))
        y.append(d - 1)
    return np.array(x), np.array(y)


def synth_set(seed, n):
    with Pool(2) as pool:
        parts = pool.starmap(synth_chunk, [(seed + i, n // 8) for i in range(8)])
    return np.concatenate([p[0] for p in parts]), np.concatenate([p[1] for p in parts])


def pendigits():
    """Independent test set: 8-point pen trajectories of real writers (UCI, via PMLB)."""
    path = CACHE / 'pendigits' / 'p.tsv.gz'
    if not path.exists():
        return None
    data = np.loadtxt(gzip.open(path, 'rt'), skiprows=1)
    data = data[data[:, -1] > 0]
    pts = data[:, :16].reshape(-1, 8, 2)
    pts[:, :, 1] = 100 - pts[:, :, 1]
    return pts, data[:, -1].astype(int) - 1


def train_cnn(x, y, epochs):
    import jax, jax.numpy as jnp
    from jax import lax

    rng = np.random.default_rng(1)
    shapes, inc = [], 1
    for c in CHANNELS:
        shapes.append((c, inc, 3, 3))
        inc = c
    shapes += [(HIDDEN, CHANNELS[-1] * 9), (9, HIDDEN)]
    params = [(jnp.array(rng.normal(0, np.sqrt(2 / np.prod(s[1:])), s), jnp.float32),
               jnp.zeros(s[0], jnp.float32)) for s in shapes]

    def forward(p, img, key=None):
        h = img.reshape(-1, 1, 28, 28)
        for w, b in p[:3]:
            h = lax.conv_general_dilated(h, w, (1, 1), 'SAME', dimension_numbers=('NCHW', 'OIHW', 'NCHW'))
            h = jnp.maximum(h + b[None, :, None, None], 0)
            h = lax.reduce_window(h, -jnp.inf, lax.max, (1, 1, 2, 2), (1, 1, 2, 2), 'VALID')
        h = h.reshape(len(h), -1)
        h = jnp.maximum(h @ p[3][0].T + p[3][1], 0)
        if key is not None:
            h = h * jax.random.bernoulli(key, 0.85, h.shape) / 0.85
        return h @ p[4][0].T + p[4][1]

    def augment(key, img):
        """Random rotation, scale, shear, shift (bilinear) and stroke thickness."""
        n = len(img)
        u = jax.random.uniform(key, (n, 8), minval=-1, maxval=1)
        a = u[:, 0] * np.radians(12)
        sx, sy = 1 + 0.18 * u[:, 1], 1 + 0.1 * u[:, 2]
        sh = 0.2 * u[:, 3]
        c, s = jnp.cos(a), jnp.sin(a)
        g = jnp.arange(28) - 13.5
        gx, gy = jnp.tile(g, 28)[None], jnp.repeat(g, 28)[None]
        X = (c[:, None] * gx + s[:, None] * gy) / sx[:, None] + sh[:, None] * gy + 13.5 + 1.8 * u[:, 4:5]
        Y = (-s[:, None] * gx + c[:, None] * gy) / sy[:, None] + 13.5 + 1.8 * u[:, 5:6]
        x0, y0 = jnp.floor(X).astype(int), jnp.floor(Y).astype(int)
        fx, fy = X - x0, Y - y0
        def at(ix, iy):
            ok = (ix >= 0) & (ix < 28) & (iy >= 0) & (iy < 28)
            return jnp.where(ok, jnp.take_along_axis(img, jnp.clip(iy * 28 + ix, 0, 783), 1), 0)
        out = (at(x0, y0) * (1 - fx) * (1 - fy) + at(x0 + 1, y0) * fx * (1 - fy)
               + at(x0, y0 + 1) * (1 - fx) * fy + at(x0 + 1, y0 + 1) * fx * fy)
        sq = out.reshape(n, 1, 28, 28)
        dil = lax.reduce_window(sq, -jnp.inf, lax.max, (1, 1, 2, 2), (1, 1, 1, 1), 'SAME').reshape(n, 784)
        ero = lax.reduce_window(sq, jnp.inf, lax.min, (1, 1, 2, 2), (1, 1, 1, 1), 'SAME').reshape(n, 784)
        t = u[:, 6:7]
        return jnp.where(t > 0, out + 0.8 * t * (dil - out), out - 0.5 * t * (ero - out))

    def loss_fn(p, img, label, key):
        k1, k2 = jax.random.split(key)
        logp = jax.nn.log_softmax(forward(p, augment(k1, img), k2))
        target = jax.nn.one_hot(label, 9) * 0.97 + 0.03 / 9
        return -(target * logp).sum(1).mean()

    batch = 128
    steps = epochs * (len(x) // batch)

    @jax.jit
    def step(p, m, v, i, img, label, key):
        g = jax.grad(loss_fn)(p, img, label, key)
        lr = 4e-3 * 0.5 * (1 + jnp.cos(np.pi * i / steps)) * jnp.minimum(1, (i + 1) / 200)
        m = jax.tree.map(lambda m, g: 0.9 * m + 0.1 * g, m, g)
        v = jax.tree.map(lambda v, g: 0.999 * v + 0.001 * g * g, v, g)
        p = jax.tree.map(
            lambda p, m, v: p * (1 - lr * 0.02) - lr * (m / (1 - 0.9 ** (i + 1))) / (jnp.sqrt(v / (1 - 0.999 ** (i + 1))) + 1e-8),
            p, m, v)
        return p, m, v

    m = jax.tree.map(jnp.zeros_like, params)
    v = jax.tree.map(jnp.zeros_like, params)
    key = jax.random.PRNGKey(0)
    i, start = 0, time.time()
    for epoch in range(epochs):
        order = rng.permutation(len(x))
        for b in range(len(x) // batch):
            idx = order[b * batch:(b + 1) * batch]
            key, sub = jax.random.split(key)
            params, m, v = step(params, m, v, i, x[idx], y[idx], sub)
            i += 1
        print(f'epoch {epoch + 1}/{epochs} {time.time() - start:.0f}s', flush=True)

    fwd = jax.jit(forward)
    def predict(p, img):
        out = np.concatenate([np.array(jax.nn.softmax(fwd(p, img[i:i + 1000]))) for i in range(0, len(img), 1000)])
        return out
    return params, predict


def quantise(params):
    """Symmetric int8 per tensor. Returns the export records and the dequantised weights."""
    records, deq = [], []
    for w, b in params:
        w = np.array(w)
        s = float(np.abs(w).max() / 127)
        q = np.round(w / s).astype(np.int8)
        bias = [round(float(v), 5) for v in np.array(b).ravel()]
        records.append({'w': base64.b64encode(q.tobytes()).decode(), 's': float(f'{s:.8g}'), 'b': bias})
        deq.append(((q * float(f'{s:.8g}')).astype(np.float32), np.array(bias, np.float32)))
    return records, deq


def features(samples):
    payload = json.dumps([{'strokes': [np.round(s, 2).tolist() for s in st], 'cell': c} for st, c in samples])
    out = subprocess.run(['node', '--experimental-strip-types', str(HERE / 'features.mjs')],
                         input=payload, capture_output=True, text=True, check=True)
    return np.array(json.loads(out.stdout), np.float32)


def scribble_data(seed, n_digits, n_scribbles):
    rng = np.random.default_rng(seed)
    samples, labels = [], []
    for i in range(n_digits):
        cell = rng.uniform(36, 110)
        kw = {'jitter': 0.05, 'wob': 0.03} if rng.random() < 0.3 else {}
        d = i % 9 + 1
        strokes = synth.to_cell(rng, synth.digit(rng, d, **kw), cell)
        if d > 1 and rng.random() < 0.12:  # a digit gone over twice is still writing
            strokes += [s + rng.normal(0, 0.02 * cell, 2) for s in strokes]
        samples.append((strokes, cell))
        labels.append(0)
    for _ in range(n_scribbles):
        cell = rng.uniform(36, 110)
        samples.append((synth.to_cell(rng, synth.scribble(rng), cell, rng.uniform(0.45, 1.15)), cell))
        labels.append(1)
    return features(samples), np.array(labels)


def train_scribble():
    """A tiny MLP on geometric features."""
    from sklearn.neural_network import MLPClassifier
    Fx, Fy = scribble_data(5, 24000, 10000)
    clf = MLPClassifier((12,), alpha=1e-3, max_iter=800, random_state=0).fit(Fx, Fy)
    Vx, Vy = scribble_data(77, 9000, 4000)
    prob = clf.predict_proba(Vx)[:, 1]
    for t in (0.5, 0.8, 0.9, 0.95, 0.98):
        print(f'scribble threshold {t}: false {np.mean(prob[Vy == 0] >= t):.5f}, detected {np.mean(prob[Vy == 1] >= t):.4f}')
    return [{'w': np.round(w.T.ravel(), 4).tolist(), 'b': np.round(b, 4).tolist()}
            for w, b in zip(clf.coefs_, clf.intercepts_)]


def scribble_source(layers):
    lines = [MARKER, 'export const SCRIBBLE_LAYERS = [']
    lines += [f"  {{ w: {json.dumps(l['w'])}, b: {json.dumps(l['b'])} }}," for l in layers]
    return '\n'.join(lines + [']', ''])


def main():
    mx, my = mnist('train')
    tx, ty = mnist('t10k')
    sx, sy = synth_set(100, 72000)
    print('data ready', len(mx), len(sx), flush=True)
    hx, hy = synth_set(9000, 9000)
    params, predict = train_cnn(np.concatenate([mx, sx]), np.concatenate([my, sy]), epochs=9)
    records, deq = quantise(params)
    sets = {'mnist_test': (tx, ty), 'synth_heldout_seed': (hx, hy)}
    pen = pendigits()
    if pen:
        sets['pendigits'] = (np.array([raster.rasterise([p]) for p in pen[0]]), pen[1])
    for name, (x, y) in sets.items():
        pf, pq = predict(params, x), predict(deq, x)
        print(f'{name}: n={len(y)} float {np.mean(pf.argmax(1) == y):.4f} int8 {np.mean(pq.argmax(1) == y):.4f}')
        print('  per digit', [round(float(np.mean(pq.argmax(1)[y == d] == d)), 3) for d in range(9)])
        print('  1 read as 7', round(float(np.mean(pq.argmax(1)[y == 0] == 6)), 4),
              ' 7 read as 1', round(float(np.mean(pq.argmax(1)[y == 6] == 0)), 4))
        for t in (0.5, 0.6, 0.7, 0.8, 0.9):
            keep = pq.max(1) >= t
            print(f'  threshold {t}: rejected {1 - keep.mean():.4f}, wrong among accepted {np.mean(pq.argmax(1)[keep] != y[keep]):.4f}')

    scribble_layers = train_scribble()

    lines = ['// Generated by scripts/handwriting/train.py. Do not edit.', '',
             '/** int8 weights (base64), their scale and the float biases: conv x3, dense x2. */',
             'export const LAYERS = [']
    lines += [f"  {{ s: {r['s']}, b: {json.dumps(r['b'])}, w: '{r['w']}' }}," for r in records]
    lines += [']', '']
    out = MODEL
    out.write_text('\n'.join(lines) + '\n' + scribble_source(scribble_layers))
    print('model.ts bytes', out.stat().st_size, 'params', sum(np.size(w) + np.size(b) for w, b in params))

    # A few samples to check that TypeScript inference matches.
    np.savez_compressed(CACHE / 'parity.npz', x=tx[:8], p=predict(deq, tx[:8]))


if __name__ == '__main__':
    if '--scribble-only' in sys.argv:  # keep the CNN, retrain the scribble classifier
        MODEL.write_text(MODEL.read_text().split(MARKER)[0] + scribble_source(train_scribble()))
    else:
        main()
