import type { SettingGroup } from '../../core/settings'

export const PIPES_SETTINGS: readonly SettingGroup[] = [
  {
    title: 'Controls',
    settings: [
      { type: 'toggle', key: 'longPress', label: 'Hold to turn back', description: 'Hold a block to turn it counter-clockwise. Once you use a pen, only the pen can do this', default: true },
      { type: 'toggle', key: 'haptics', label: 'Vibration', description: 'Feel turning, reaching a destination and winning. Android only, and not while the phone is on silent', default: true },
    ],
  },
  {
    title: 'Display',
    settings: [
      { type: 'toggle', key: 'showTimer', label: 'Timer', description: 'Updates once per minute to spare e-ink screens', default: true },
    ],
  },
]
