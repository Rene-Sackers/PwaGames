const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false">${paths}</svg>`

export const BACK_ICON = svg('<path d="M15 4l-8 8 8 8"/>')
export const NEXT_ICON = svg('<path d="M9 4l8 8-8 8"/>')
export const SETTINGS_ICON = svg(
  '<path d="M4 6h9M19 6h1M4 12h1M11 12h9M4 18h9M19 18h1"/><circle cx="16" cy="6" r="2.5"/><circle cx="8" cy="12" r="2.5"/><circle cx="16" cy="18" r="2.5"/>',
)
export const UNDO_ICON = svg('<path d="M9 5L4 10l5 5M4 10h10a6 6 0 010 12h-2" transform="translate(0 -2)"/>')
export const REDO_ICON = svg('<path d="M15 5l5 5-5 5M20 10H10a6 6 0 000 12h2" transform="translate(0 -2)"/>')
export const NEW_GAME_ICON = svg('<path d="M12 5v14M5 12h14"/>')
