import { colors } from './colors';

export type AppearanceMode = 'light' | 'dark' | 'system';
export type ResolvedThemeMode = 'light' | 'dark';

export interface AlphaBorderScale {
  subtle: string;
  default: string;
  strong: string;
  accent: string;
}

export const alphaBorders: Record<ResolvedThemeMode, AlphaBorderScale> = {
  light: {
    subtle: 'rgba(22, 25, 30, 0.06)',
    default: 'rgba(22, 25, 30, 0.10)',
    strong: 'rgba(22, 25, 30, 0.14)',
    accent: 'rgba(252, 128, 25, 0.24)',
  },
  dark: {
    subtle: 'rgba(255, 255, 255, 0.06)',
    default: 'rgba(255, 255, 255, 0.10)',
    strong: 'rgba(255, 255, 255, 0.16)',
    accent: 'rgba(255, 146, 51, 0.30)',
  },
} as const;

export interface ThemePalette {
  mode: ResolvedThemeMode;
  brand: { [K in keyof typeof colors.brand]: string };
  background: {
    primary: string;
    secondary: string;
    tertiary: string;
    canvas: string;
  };
  surface: {
    card: string;
    elevated: string;
    interactive: string;
    muted: string;
    warmTint: string;
    successTint: string;
    infoTint: string;
    warningTint: string;
    errorTint: string;
    scrim: string;
    scrimLight: string;
  };
  text: {
    primary: string;
    secondary: string;
    tertiary: string;
    muted: string;
    inverse: string;
    brand: string;
  };
  border: AlphaBorderScale;
  status: { [K in keyof typeof colors.status]: string };
  dietary: typeof colors.dietary;
  scribble: {
    primary: string;
    highlight: string;
    deep: string;
  };
}

export const lightPalette: ThemePalette = {
  mode: 'light',
  brand: colors.brand,
  background: {
    primary: colors.background.primary,
    secondary: colors.background.secondary,
    tertiary: colors.background.tertiary,
    canvas: '#F6F7F9',
  },
  surface: {
    card: '#FFFFFF',
    elevated: '#FFFFFF',
    interactive: '#F3F4F7',
    muted: colors.surface.muted,
    warmTint: colors.background.warmTint,
    successTint: colors.status.successBg,
    infoTint: '#EEF4FF',
    warningTint: '#FFF6E8',
    errorTint: '#FDECEE',
    scrim: colors.surface.overlay,
    scrimLight: colors.surface.scrimTop,
  },
  text: {
    primary: colors.text.primary,
    secondary: colors.text.secondary,
    tertiary: colors.text.tertiary,
    muted: colors.text.muted,
    inverse: colors.text.inverse,
    brand: colors.brand.primary,
  },
  border: alphaBorders.light,
  status: colors.status,
  dietary: colors.dietary,
  scribble: {
    primary: '#3975F5',
    highlight: '#76A4FF',
    deep: '#2454C6',
  },
};

export const darkPalette: ThemePalette = {
  mode: 'dark',
  brand: {
    ...colors.brand,
    primary: '#FF8E33',
    primaryLight: '#FFA65C',
    primaryTint: 'rgba(255, 142, 51, 0.16)',
  },
  background: {
    primary: '#101114',
    secondary: '#16181C',
    tertiary: '#1D2025',
    canvas: '#101114',
  },
  surface: {
    card: '#16181C',
    elevated: '#1D2025',
    interactive: '#252930',
    muted: '#1D2025',
    warmTint: '#261C14',
    successTint: '#12271F',
    infoTint: '#141F33',
    warningTint: '#271E12',
    errorTint: '#2A1519',
    scrim: 'rgba(8, 10, 14, 0.72)',
    scrimLight: 'rgba(8, 10, 14, 0.28)',
  },
  text: {
    primary: '#F4F6FA',
    secondary: '#B5BCC9',
    tertiary: '#8B92A0',
    muted: '#6E7482',
    inverse: '#FFFFFF',
    brand: '#FF9847',
  },
  border: alphaBorders.dark,
  status: {
    ...colors.status,
    success: '#24BE84',
    successDark: '#36D399',
    info: '#6098FF',
  },
  dietary: colors.dietary,
  scribble: {
    primary: '#588DFF',
    highlight: '#8CB3FF',
    deep: '#3975F5',
  },
};

export function getPalette(mode: ResolvedThemeMode): ThemePalette {
  return mode === 'dark' ? darkPalette : lightPalette;
}
