import { Platform, TextStyle } from 'react-native';

/**
 * Inter geometric sans-serif font stack (SIL Open Font License 1.1),
 * loaded via @expo-google-fonts/inter with platform-safe fallback.
 */
export const fontFamilies = {
  regular: Platform.select({
    web: 'Inter_400Regular, system-ui, sans-serif',
    default: 'Inter_400Regular',
  }) as string,
  medium: Platform.select({
    web: 'Inter_500Medium, system-ui, sans-serif',
    default: 'Inter_500Medium',
  }) as string,
  semibold: Platform.select({
    web: 'Inter_600SemiBold, system-ui, sans-serif',
    default: 'Inter_600SemiBold',
  }) as string,
  bold: Platform.select({
    web: 'Inter_700Bold, system-ui, sans-serif',
    default: 'Inter_700Bold',
  }) as string,
  extrabold: Platform.select({
    web: 'Inter_800ExtraBold, system-ui, sans-serif',
    default: 'Inter_800ExtraBold',
  }) as string,
} as const;

export const tabularNumsStyle: TextStyle = {
  fontVariant: ['tabular-nums'],
};

export const fontWeights = {
  regular: '400' as TextStyle['fontWeight'],
  medium: '500' as TextStyle['fontWeight'],
  semibold: '600' as TextStyle['fontWeight'],
  bold: '700' as TextStyle['fontWeight'],
  extrabold: '800' as TextStyle['fontWeight'],
} as const;

export const fontSizes = {
  xs: 10,
  sm: 12,
  md: 13,
  base: 14,
  lg: 16,
  xl: 18,
  xxl: 20,
  xxxl: 24,
  display: 28,
} as const;

export const lineHeights = {
  xs: 14,
  sm: 16,
  md: 18,
  base: 20,
  lg: 22,
  xl: 24,
  xxl: 26,
  xxxl: 30,
  display: 34,
} as const;

export const letterSpacing = {
  tight: -0.4,
  snug: -0.2,
  normal: 0,
  wide: 0.4,
  wider: 0.8,
  uppercase: 1.1,
} as const;

export const typographyVariants = {
  display: {
    fontFamily: fontFamilies.bold,
    fontSize: fontSizes.display,
    lineHeight: lineHeights.display,
    fontWeight: fontWeights.extrabold,
    letterSpacing: letterSpacing.tight,
  },
  h1: {
    fontFamily: fontFamilies.bold,
    fontSize: fontSizes.xxxl,
    lineHeight: lineHeights.xxxl,
    fontWeight: fontWeights.extrabold,
    letterSpacing: letterSpacing.tight,
  },
  h2: {
    fontFamily: fontFamilies.bold,
    fontSize: fontSizes.xxl,
    lineHeight: lineHeights.xxl,
    fontWeight: fontWeights.bold,
    letterSpacing: letterSpacing.snug,
  },
  h3: {
    fontFamily: fontFamilies.bold,
    fontSize: fontSizes.xl,
    lineHeight: lineHeights.xl,
    fontWeight: fontWeights.bold,
    letterSpacing: letterSpacing.snug,
  },
  title: {
    fontFamily: fontFamilies.medium,
    fontSize: fontSizes.lg,
    lineHeight: lineHeights.lg,
    fontWeight: fontWeights.bold,
    letterSpacing: letterSpacing.normal,
  },
  subtitle: {
    fontFamily: fontFamilies.medium,
    fontSize: fontSizes.base,
    lineHeight: lineHeights.base,
    fontWeight: fontWeights.semibold,
    letterSpacing: letterSpacing.normal,
  },
  body: {
    fontFamily: fontFamilies.regular,
    fontSize: fontSizes.base,
    lineHeight: lineHeights.base,
    fontWeight: fontWeights.regular,
    letterSpacing: letterSpacing.normal,
  },
  bodyMedium: {
    fontFamily: fontFamilies.medium,
    fontSize: fontSizes.base,
    lineHeight: lineHeights.base,
    fontWeight: fontWeights.medium,
    letterSpacing: letterSpacing.normal,
  },
  bodySmall: {
    fontFamily: fontFamilies.regular,
    fontSize: fontSizes.md,
    lineHeight: lineHeights.md,
    fontWeight: fontWeights.regular,
    letterSpacing: letterSpacing.normal,
  },
  caption: {
    fontFamily: fontFamilies.regular,
    fontSize: fontSizes.sm,
    lineHeight: lineHeights.sm,
    fontWeight: fontWeights.regular,
    letterSpacing: letterSpacing.normal,
  },
  captionBold: {
    fontFamily: fontFamilies.medium,
    fontSize: fontSizes.sm,
    lineHeight: lineHeights.sm,
    fontWeight: fontWeights.bold,
    letterSpacing: letterSpacing.wide,
  },
  overline: {
    fontFamily: fontFamilies.bold,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    fontWeight: fontWeights.extrabold,
    letterSpacing: letterSpacing.uppercase,
  },
  button: {
    fontFamily: fontFamilies.bold,
    fontSize: fontSizes.base,
    lineHeight: lineHeights.base,
    fontWeight: fontWeights.bold,
    letterSpacing: letterSpacing.wide,
  },
  badge: {
    fontFamily: fontFamilies.semibold,
    fontSize: fontSizes.xs,
    lineHeight: lineHeights.xs,
    fontWeight: fontWeights.semibold,
    letterSpacing: letterSpacing.wide,
  },
  price: {
    fontFamily: fontFamilies.semibold,
    fontSize: fontSizes.lg,
    lineHeight: lineHeights.lg,
    fontWeight: fontWeights.semibold,
    letterSpacing: letterSpacing.normal,
    fontVariant: ['tabular-nums'] as TextStyle['fontVariant'],
  },
  etaDisplay: {
    fontFamily: fontFamilies.extrabold,
    fontSize: fontSizes.display,
    lineHeight: lineHeights.display,
    fontWeight: fontWeights.extrabold,
    letterSpacing: letterSpacing.tight,
    fontVariant: ['tabular-nums'] as TextStyle['fontVariant'],
  },
} as const;

export type TypographyVariant = keyof typeof typographyVariants;
