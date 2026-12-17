/**
 * 4dp-aligned spacing, layout, component dimension, and aspect ratio tokens.
 */
export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
  huge: 48,
} as const;

export const layout = {
  screenHorizontal: 16,
  sectionGap: 24,
  cardPadding: 12,
  cardGap: 12,
  listItemGap: 14,
  bottomTabHeight: 60,
  headerHeight: 56,
  maxContentWidth: 480,
} as const;

export const viewports = {
  compact: 360,
  standard: 393,
  large: 412,
  extraLarge: 430,
} as const;

export const iconSizes = {
  xs: 12,
  sm: 16,
  md: 20,
  lg: 24,
  xl: 28,
  xxl: 36,
} as const;

export const buttonHeights = {
  sm: 34,
  md: 44,
  lg: 50,
} as const;

export const imageAspectRatios = {
  square: 1,
  foodCard: 4 / 3,
  restaurantCard: 16 / 10,
  restaurantHero: 16 / 9,
  banner: 2.1,
  dishThumb: 1,
} as const;

export type Spacing = typeof spacing;
export type Layout = typeof layout;
