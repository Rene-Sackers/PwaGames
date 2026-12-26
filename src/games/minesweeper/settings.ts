import type { SettingGroup } from '../../core/settings'

export const MINESWEEPER_SETTINGS: readonly SettingGroup[] = [
  {
    title: 'Controls',
    settings: [
      { type: 'toggle', key: 'longPress', label: 'Long press', description: 'Hold a cell to do the opposite of the Open/Flag button. Once you use a pen, only the pen can do this', default: true },
      { type: 'toggle', key: 'penStroke', label: 'Pen stroke flags', description: 'Draw a short line through a cell to place or remove a flag', default: true },
      { type: 'toggle', key: 'openAround', label: 'Open around numbers', description: 'Tap a number with all its flags placed to open the other cells around it', default: true },
      { type: 'toggle', key: 'haptics', label: 'Vibration', description: 'Feel opening, flags, mines and winning. Not available on iPhone, iPad and devices that cannot vibrate', default: true },
    ],
  },
  {
    title: 'Display',
    settings: [
      { type: 'toggle', key: 'showTimer', label: 'Timer', description: 'Updates once per minute to spare e-ink screens', default: true },
    ],
  },
]
