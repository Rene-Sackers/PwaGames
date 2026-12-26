# PwaGames

Small offline games in the browser, made for phones, tablets and especially e-ink tablets. A static installable web app: TypeScript and Vite, no UI framework, no server.

## Features

- Installable, works fully offline after the first visit, also from a sub-path such as GitHub Pages.
- E-ink friendly: no animations or shadows, minimal screen updates, game screens never scroll.
- Games are saved on the device (localStorage).
- Updates are offered in the main menu and never interrupt a game.
- Targets old e-ink WebViews: Chromium 87 and Safari 14.

## Themes

Automatic (follows the device: e-ink hints first, then light/dark), Light, Dark, Sepia, Midnight, E-ink black/white, E-ink inverted and E-ink colour (Kaleido, Gallery). All colours live in `src/app/themes.css`.

## Sudoku

Pen and touch Sudoku in four difficulties.

## Handwriting model

Digits written with a pen are recognised on the device.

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
