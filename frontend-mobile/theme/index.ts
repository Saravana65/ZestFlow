import {
  animations,
  durations,
  easings,
  fittsTargets,
  gestureResistance,
  interactionScales,
  motionDurations,
  popoverScales,
  springs,
  staggerIntervals,
} from './animations';
import { colors } from './colors';
import { radius } from './radius';
import { shadows } from './shadows';
import {
  bottomSheetTokens,
  buttonHeights,
  imageAspectRatios,
  layout,
  touchTargets,
  viewports,
} from './layout';
import { iconFamily, iconPairings, iconSizes } from './icons';
import { spacing } from './spacing';
import {
  fontFamilies,
  fontSizes,
  fontWeights,
  letterSpacing,
  lineHeights,
  tabularNumsStyle,
  typographyVariants,
} from './typography';

export const theme = {
  colors,
  typography: {
    families: fontFamilies,
    sizes: fontSizes,
    weights: fontWeights,
    lineHeights,
    letterSpacing,
    variants: typographyVariants,
  },
  spacing,
  layout,
  viewports,
  iconSizes,
  iconFamily,
  iconPairings,
  buttonHeights,
  touchTargets,
  bottomSheetTokens,
  imageAspectRatios,
  tabularNumsStyle,
  radius,
  shadows,
  animations,
  durations,
  easings,
  fittsTargets,
  gestureResistance,
  motionDurations,
  springs,
  staggerIntervals,
  interactionScales,
} as const;

export type Theme = typeof theme;

export * from './appearance';
export * from './blending';
export * from './depth';
export * from './gradients';
export * from './surfaces';
export * from './visualEffects';

export type { TypographyVariant } from './typography';
export {
  animations,
  bottomSheetTokens,
  buttonHeights,
  colors,
  durations,
  easings,
  fittsTargets,
  fontFamilies,
  fontSizes,
  fontWeights,
  gestureResistance,
  iconFamily,
  iconPairings,
  iconSizes,
  imageAspectRatios,
  interactionScales,
  layout,
  letterSpacing,
  lineHeights,
  motionDurations,
  popoverScales,
  radius,
  shadows,
  spacing,
  springs,
  staggerIntervals,
  tabularNumsStyle,
  touchTargets,
  typographyVariants,
  viewports,
};
