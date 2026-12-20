/** Meal Direct brand tokens, matching the web apps' globals.css. */
export const colors = {
  primary: '#0B6B4F',
  primaryStrong: '#074C39',
  primarySoft: '#E3F1EB',
  accent: '#F3B33D',
  success: '#16845B',
  warning: '#B96A05',
  danger: '#B42318',
  info: '#2764C5',
  ink: '#10231C',
  muted: '#617069',
  canvas: '#F7F8F4',
  surface: '#FFFFFF',
  border: '#E3E7E1',
  white: '#FFFFFF',
} as const;

export const toneColors = {
  success: { fg: '#0E6A48', bg: '#E2F3EB' },
  warning: { fg: '#8A4F04', bg: '#FCF0DD' },
  danger: { fg: '#B42318', bg: '#FBE7E5' },
  info: { fg: '#1F4F9C', bg: '#E5EDFA' },
  neutral: { fg: '#4D5A54', bg: '#EEF0EC' },
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
export const font = { xs: 12, sm: 13, md: 15, lg: 17, xl: 20, xxl: 26 } as const;
