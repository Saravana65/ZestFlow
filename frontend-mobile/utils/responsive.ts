import { PixelRatio } from 'react-native';

import { viewports } from '@/theme';

export type ViewportTier = 'compact' | 'standard' | 'large' | 'extraLarge';

/**
 * Classifies a screen width (in dp) into one of the target Android viewport tiers.
 */
export function getViewportTier(width: number): ViewportTier {
  if (width < viewports.standard) return 'compact';
  if (width < viewports.large) return 'standard';
  if (width < viewports.extraLarge) return 'large';
  return 'extraLarge';
}

/**
 * Scales a base dp measurement proportionally for compact (360dp) to large (430dp) viewports
 * with clamped bounds so typography and controls never distort.
 */
export function scaleByWidth(size: number, screenWidth: number, baseWidth = viewports.standard): number {
  const ratio = Math.min(Math.max(screenWidth / baseWidth, 0.88), 1.15);
  return PixelRatio.roundToNearestPixel(size * ratio);
}

/**
 * Computes responsive card width for horizontal carousels so the next card peeks cleanly.
 */
export function getCarouselCardWidth(screenWidth: number, horizontalPadding: number): number {
  const available = Math.max(screenWidth - horizontalPadding * 2, 260);
  return Math.round(available * 0.78);
}
