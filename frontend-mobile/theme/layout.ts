/**
 * Layout, viewport, touch-target, bottom-sheet, and aspect ratio tokens.
 */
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

export const buttonHeights = {
  sm: 36,
  md: 44,
  lg: 50,
} as const;

export const touchTargets = {
  minSize: 48,
  compactSize: 44,
  hitSlop: { top: 8, bottom: 8, left: 8, right: 8 },
} as const;

export const bottomSheetTokens = {
  borderRadius: 24,
  dragHandleWidth: 40,
  dragHandleHeight: 4,
  headerMinHeight: 52,
  horizontalPadding: 16,
  backdropOpacity: 0.55,
} as const;

export const imageAspectRatios = {
  square: 1,
  foodCard: 4 / 3,
  restaurantCard: 16 / 10,
  restaurantHero: 16 / 9,
  banner: 2.1,
  dishThumb: 1,
} as const;

export type Layout = typeof layout;
