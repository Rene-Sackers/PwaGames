# Architecture

Vite + TypeScript, no UI framework, no runtime dependencies. Static files only.

- `src/core` – contracts shared by the shell and all games: `game.ts`, `settings.ts`, `storage.ts`, `theme.ts`
- `src/app` – shell: hash router, main menu, settings page, dialogs, `themes.css`, PWA registration
- `src/games/registry.ts` – list of all `GameDefinition`s; adding a game means adding a folder and one entry here
- `src/games/sudoku`, `src/games/minesweeper`, `src/games/pipes` – `engine/` (pure logic, no DOM), `ui/`, `settings.ts`, `types.ts`
- `src/app/palmGuard.ts` – keeps a resting hand from pressing buttons; for every game that is played with a pen
- `src/app/boardInput.ts`, `src/app/boardLayout.ts` – taps, long presses and pen strokes on a board of square cells, and its size and place on the screen
- `src/handwriting` – offline digit recognition and scribble detection, reusable by other games

## E-ink rules

1. No animations, transitions, hover effects, shadows, gradients or blur. Never animate, not even a spinner.
2. Change as little of the DOM as possible: update only the cells/buttons whose look actually changed. Never re-render a whole board for a tap.
3. Avoid scrolling. A game screen always fits the viewport, in portrait and landscape.
4. No repeating timers faster than once per minute.
5. Colours come only from the CSS custom properties in `src/app/themes.css`. In the black/white themes every state must be recognisable without colour or subtle greys (borders, inversion, weight, patterns).
6. Touch targets are at least 44 CSS px where the screen allows it.
7. Support Chromium 87 and Safari 14: no CSS nesting, `:has()`, container queries, `color-mix()`, or `dvh` without fallback.
