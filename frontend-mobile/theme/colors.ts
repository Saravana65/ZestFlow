/**
 * Centralized colour palette for ZestFlow-Mobile.
 * Inspired by modern Android food-delivery visual hierarchy with high-contrast
 * typography, warm tangerine-orange brand accents, and crisp neutral surfaces.
 */
export const colors = {
  brand: {
    primary: '#FC8019',
    primaryDark: '#E06B0A',
    primaryLight: '#FF9F4A',
    primaryTint: '#FFF3E8',
    primaryTintStrong: '#FFE4CC',
    secondary: '#1C1C1C',
    accentBlue: '#256FEF',
    accentBlueTint: '#EBF2FE',
    gold: '#D9822B',
    goldTint: '#FFF8EB',
  },
  background: {
    primary: '#FFFFFF',
    secondary: '#F5F5F7',
    tertiary: '#E9EAEF',
    warmTint: '#FFF9F4',
    dark: '#16181D',
  },
  surface: {
    card: '#FFFFFF',
    elevated: '#FFFFFF',
    muted: '#F8F8FA',
    pressed: '#F0F1F4',
    skeleton: '#E8EAED',
    skeletonHighlight: '#F5F6F8',
    overlay: 'rgba(2, 6, 12, 0.55)',
    scrimTop: 'rgba(2, 6, 12, 0.0)',
    scrimBottom: 'rgba(2, 6, 12, 0.78)',
  },
  text: {
    primary: '#16191E',
    secondary: '#535665',
    tertiary: '#686B78',
    muted: '#6E717E',
    inverse: '#FFFFFF',
    brand: '#FC8019',
    link: '#256FEF',
  },
  border: {
    subtle: '#E8E8EB',
    default: '#D4D5D9',
    strong: '#B4B6BE',
    focus: '#FC8019',
  },
  status: {
    success: '#1BA672',
    successDark: '#138258',
    successBg: '#E8F7F1',
    warning: '#F59E0B',
    warningBg: '#FEF3C7',
    error: '#E43B4F',
    errorBg: '#FDECEE',
    info: '#256FEF',
    infoBg: '#EBF2FE',
  },
  dietary: {
    veg: '#0F8A65',
    nonVeg: '#E43B4F',
    egg: '#D9822B',
  },
} as const;

export type Colors = typeof colors;
