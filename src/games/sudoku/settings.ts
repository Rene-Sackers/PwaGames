import type { SettingGroup } from '../../core/settings'

export const SUDOKU_SETTINGS: readonly SettingGroup[] = [
  {
    title: 'Highlighting',
    settings: [
      { type: 'toggle', key: 'highlightLines', label: 'Row and column', description: 'Highlight the row and column of the selected cell', default: true },
      { type: 'toggle', key: 'highlightBox', label: '3×3 box', description: 'Highlight the box of the selected cell', default: true },
      { type: 'toggle', key: 'highlightSame', label: 'Same numbers', description: 'Highlight equal numbers and notes across the board', default: true },
    ],
  },
  {
    title: 'Pen',
    settings: [
      { type: 'toggle', key: 'penInput', label: 'Write with the pen', description: 'Write a number in a cell to enter it', default: true },
      { type: 'toggle', key: 'scribbleErase', label: 'Scribble to clear', description: 'Scribble through a cell to clear it', default: true },
      {
        type: 'choice',
        key: 'recognitionDelay',
        label: 'Recognition speed',
        description: 'How long to wait after lifting the pen',
        options: [
          { value: '350', label: 'Fast' },
          { value: '650', label: 'Normal' },
          { value: '1100', label: 'Slow' },
        ],
        default: '650',
      },
    ],
  },
  {
    title: 'Help',
    settings: [
      {
        type: 'choice',
        key: 'mistakes',
        label: 'Show mistakes',
        options: [
          { value: 'off', label: 'Never' },
          { value: 'conflicts', label: 'Duplicates', description: 'Same number twice in a row, column or box' },
          { value: 'solution', label: 'All mistakes', description: 'Compare with the solution' },
        ],
        default: 'conflicts',
      },
      { type: 'toggle', key: 'autoRemoveNotes', label: 'Tidy notes automatically', description: 'Entering a number removes it from notes in the same row, column and box', default: true },
      { type: 'toggle', key: 'showRemaining', label: 'Remaining count', description: 'Show how many of each number are left', default: true },
      { type: 'toggle', key: 'showTimer', label: 'Timer', description: 'Updates once per minute to spare e-ink screens', default: true },
    ],
  },
]
