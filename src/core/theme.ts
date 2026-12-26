export type ThemeId = 'light' | 'dark' | 'sepia' | 'midnight' | 'eink-mono' | 'eink-mono-dark' | 'eink-color'

/** `auto` follows the device: e-ink hints first, then the light/dark preference. */
export type ThemeChoice = ThemeId | 'auto'

export interface ThemeInfo {
  id: ThemeId
  name: string
  description: string
  dark: boolean
  eink: boolean
  /** Used for <meta name="theme-color">. Must equal --color-bg in themes.css. */
  background: string
}

export const THEMES: readonly ThemeInfo[] = [
  { id: 'light', name: 'Light', description: 'Neutral light colours', dark: false, eink: false, background: '#ffffff' },
  { id: 'dark', name: 'Dark', description: 'Soft dark grey', dark: true, eink: false, background: '#1b1d21' },
  { id: 'sepia', name: 'Sepia', description: 'Warm paper tones', dark: false, eink: false, background: '#f6eedd' },
  { id: 'midnight', name: 'Midnight', description: 'True black for OLED', dark: true, eink: false, background: '#000000' },
  { id: 'eink-mono', name: 'E-ink black/white', description: 'Pure contrast, borders and patterns instead of colour', dark: false, eink: true, background: '#ffffff' },
  { id: 'eink-mono-dark', name: 'E-ink inverted', description: 'White on black for black/white e-ink', dark: true, eink: true, background: '#000000' },
  { id: 'eink-color', name: 'E-ink colour', description: 'Saturated fills for colour e-ink (Kaleido, Gallery)', dark: false, eink: true, background: '#ffffff' },
]
