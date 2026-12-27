# PwaGames

<a href="https://rene-sackers.github.io/PwaGames/"><img src="docs/play-now.png" width="208" alt="Play now"></a>

Small offline games in the browser, made for phones, tablets and especially e-ink tablets. A static installable web app: TypeScript and Vite, no UI framework, no server.

[![Sudoku, Minesweeper and Pipes, each shown on a phone in a different theme](docs/games.png)](https://rene-sackers.github.io/PwaGames/)

**Seven themes, three of them made for e-ink:**

![The seven themes: Light, Dark, Sepia, Midnight, E-ink black/white, E-ink inverted and E-ink colour](docs/themes.png)

## Features

- Installable, works fully offline after the first visit, also from a sub-path such as GitHub Pages.
- E-ink friendly: no animations or shadows, minimal screen updates, game screens never scroll.
- Games are saved on the device (localStorage).
- Updates are offered in the main menu and never interrupt a game.
- Targets old e-ink WebViews: Chromium 87 and Safari 14.

## Themes

Automatic (follows the device: e-ink hints first, then light/dark), Light, Dark, Sepia, Midnight, E-ink black/white, E-ink inverted and E-ink colour (Kaleido, Gallery). All colours live in `src/app/themes.css`.

## Sudoku

Pen and touch Sudoku in four difficulties. The game is saved after every change and resumed directly; **+** in the header starts a new one.

**Controls**

- Tap a cell to select it (tap again to deselect), then tap a number. Tapping the number it holds clears it.
- **Notes** switches the numbers to pencil marks; also **Clear**, **Undo** and **Redo**.
- Pen: write a digit straight into a cell, scribble to clear it. Fingers and the mouse never write.
- Keyboard: arrows, 1-9, 0 / Backspace / Delete, N (notes), Ctrl+Z, Ctrl+Y.

**Notes** have fixed places, clockwise around the cell with 9 in the centre:

```
1 2 3
8 9 4
7 6 5
```

**Settings**: highlighting (row and column, box, same numbers), pen writing, scribble to clear, recognition speed, showing mistakes (never, duplicates, compared with the solution), tidying notes automatically, remaining counts and timer.

## Minesweeper

Four levels. The board is made to fit the screen, so its size differs per device; it turns with the screen.
Every board can be solved without guessing. Easy and Medium need only the numbers; Hard and Expert may also need trying out possibilities or counting the mines left.

**Controls**

- Tap a cell to open it; the first tap always opens an empty area. The **Open/Flag** button switches what a tap does.
- Hold a cell to do the opposite. Once a pen is in use only the pen can do this, because a finger that stays down is then the resting hand.
- Pen: draw a short line through a cell to place or remove a flag.
- Tap a number with all its flags placed to open the cells around it.
- Mouse: right click flags. Keyboard: arrows, Enter or Space, F (flag), M (switch mode), Ctrl+Z, Ctrl+Y.

After a mine you can undo and continue or retry the same board; such a game does not count for best times.

**Settings**: long press, pen stroke, opening around numbers, vibration (Android only) and timer.

## Pipes

Turn the blocks until water flows from the source to every destination. Some blocks are decoys, loose ends don't matter and there can be several solutions.
Four levels: higher ones have more destinations, more decoys and larger boards, as far as the screen allows. The board turns with the screen.

**Controls**

- Tap a block to turn it a quarter clockwise; hold it to turn it back. Once a pen is in use only the pen can hold.
- Mouse: right click turns back. Keyboard: arrows, Enter or Space, B or Shift+Enter (turn back), Ctrl+Z, Ctrl+Y.

**Settings**: hold to turn back, vibration (Android only) and timer.

## Handwriting model

Digits written with a pen are recognised on the device.

A 29k-parameter int8 CNN (digits 1-9) and a small scribble detector run in plain TypeScript, in a few ms on a desktop.
They are trained on MNIST plus synthetic European-style pen strokes; see `scripts/handwriting/README.md`.
MNIST test without zeros: 99.3%. Synthetic held-out templates: 99.8% read correctly.
On synthetic ink no digit in 9,900 was taken for a scribble, and 94% of scribbles (3-11 passes) were caught; real pen data may score lower.

## Develop

Needs Node 24 (or 22).

```sh
npm install
npm run dev       # development server (no service worker)
npm test          # unit tests
npm run build     # type check and build into dist/
npm run preview   # serve the build, including the service worker
```

The icons in `public/icons` are PNG renders of `icon.svg` (the maskable and Apple icons use a full white background).

## Deploy to GitHub Pages

1. Push to `master` on GitHub.
2. In the repository, set Settings > Pages > Source to **GitHub Actions**.

`.github/workflows/deploy.yml` then tests, builds and publishes on every push, or by hand from the Actions tab.

## Add a game

1. Create `src/games/<id>/` and export a `GameDefinition` (see `src/core/game.ts`): name, icon (inline SVG with `currentColor`), settings groups, a save summary and a lazy `load()`.
2. Add it to `src/games/registry.ts`.

The shell provides the menu card, header, settings page, dialogs and saving. Read `ARCHITECTURE.md` for the e-ink rules; shared CSS classes are listed at the top of `src/app/base.css`.
