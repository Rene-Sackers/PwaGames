# Handwriting model

Trains the two small networks embedded in `src/handwriting/model.ts`:

- digit CNN (1-9): 3 conv layers and 2 dense layers, about 29k parameters, int8 weights;
- scribble detector: 11 geometric features, one hidden layer of 12.

## Reproduce

Needs Python 3 with numpy, scikit-learn and jax (CPU), and Node 22.6 or newer.

```sh
pip install numpy scikit-learn jax
mkdir -p scripts/.cache/mnist scripts/.cache/pendigits
for f in train-images-idx3 train-labels-idx1 t10k-images-idx3 t10k-labels-idx1; do
  curl -fL -o scripts/.cache/mnist/$f-ubyte.gz https://raw.githubusercontent.com/fgnt/mnist/master/$f-ubyte.gz
done
# Optional independent test set (never trained on):
curl -fL -o scripts/.cache/pendigits/p.tsv.gz \
  https://media.githubusercontent.com/media/EpistasisLab/pmlb/master/datasets/pendigits/pendigits.tsv.gz
python3 scripts/handwriting/train.py          # about 8 minutes on 2 CPU cores
python3 scripts/handwriting/make_fixtures.py  # test fixtures, held-out seed
# After changing only the scribble features: python3 scripts/handwriting/train.py --scribble-only
npx vitest run src/handwriting
```

## Files

| File | Purpose |
| --- | --- |
| `raster.py` | strokes to 28x28; must stay equivalent to `src/handwriting/raster.ts` |
| `synth.py` | digit stroke templates (European styles) and scribble generator |
| `features.mjs` | runs the TypeScript scribble features for training |
| `train.py` | data, training, int8 export, evaluation |
| `make_fixtures.py` | fixtures, including templates never used in training |

The thresholds for tap, scribble and unknown are constants in `src/handwriting/index.ts`.
