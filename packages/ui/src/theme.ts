/**
 * Meal Direct design tokens, matching the web apps (globals.css): Inter for
 * text, Space Grotesk for headings and numbers, rounded glass-style cards,
 * light and dark palettes.
 */
export type Palette = {
  scheme: 'light' | 'dark';
  primary: string;
  primaryStrong: string;
  /** Primary used as text/icon on the canvas (lighter in dark mode). */
  primaryText: string;
  primarySoft: string;
  accent: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
  ink: string;
  muted: string;
  canvas: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  white: string;
  header: string;
  overlay: string;
  tones: Record<'success' | 'warning' | 'danger' | 'info' | 'neutral', { fg: string; bg: string }>;
};

export const lightPalette: Palette = {
  scheme: 'light',
  primary: '#0B6B4F',
  primaryStrong: '#074C39',
  primaryText: '#0B6B4F',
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
  surfaceAlt: '#F1F3EE',
  border: '#E5E9E3',
  white: '#FFFFFF',
  header: '#0B6B4F',
  overlay: 'rgba(16,35,28,0.45)',
  tones: {
    success: { fg: '#0E6A48', bg: '#E2F3EB' },
    warning: { fg: '#8A4F04', bg: '#FCF0DD' },
    danger: { fg: '#B42318', bg: '#FBE7E5' },
    info: { fg: '#1F4F9C', bg: '#E5EDFA' },
    neutral: { fg: '#4D5A54', bg: '#EEF0EC' },
  },
};

export const darkPalette: Palette = {
  scheme: 'dark',
  primary: '#0B6B4F',
  primaryStrong: '#074C39',
  primaryText: '#4CC79A',
  primarySoft: '#123A2C',
  accent: '#F3B33D',
  success: '#3FB68B',
  warning: '#E9A23B',
  danger: '#F0645A',
  info: '#6E9BEA',
  ink: '#F1F5F3',
  muted: '#93A39B',
  canvas: '#0B1712',
  surface: '#13241D',
  surfaceAlt: '#1A2F26',
  border: '#24392F',
  white: '#FFFFFF',
  header: '#0C2219',
  overlay: 'rgba(0,0,0,0.6)',
  tones: {
    success: { fg: '#6FD6AC', bg: '#14382A' },
    warning: { fg: '#F2BE6E', bg: '#3A2A10' },
    danger: { fg: '#F59B93', bg: '#3D1A17' },
    info: { fg: '#9DBBF2', bg: '#18284A' },
    neutral: { fg: '#B5C2BC', bg: '#22332B' },
  },
};

/** Static light palette for code that cannot use the theme hook. */
export const colors = lightPalette;

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  display: 'SpaceGrotesk_700Bold',
  displayMedium: 'SpaceGrotesk_500Medium',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 14, lg: 20, xl: 24, pill: 999 } as const;
export const font = { xs: 12, sm: 13, md: 15, lg: 17, xl: 20, xxl: 26, xxxl: 30 } as const;
