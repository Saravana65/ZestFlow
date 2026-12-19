import { PixelRatio } from 'react-native';

import { viewports } from '@/theme';

export type ViewportTier = 'compact' | 'standard' | 'large' | 'extraLarge';
export type ScreenBreakpoint = 'mobile' | 'tablet' | 'laptop' | 'desktop';

export interface ResponsiveLayoutMetrics {
  breakpoint: ScreenBreakpoint;
  isMobile: boolean;
  isTablet: boolean;
  isLaptop: boolean;
  isDesktop: boolean;
  isWide: boolean;
  contentMaxWidth: number;
  narrowMaxWidth: number;
  gridColumns: number;
  dishColumns: number;
  horizontalPadding: number;
}

/**
 * Classifies a screen width (in dp) into one of the target Android viewport tiers.
 */
export function getViewportTier(width: number): ViewportTier {
  if (width < viewports.standard) return 'compact';
  if (width < viewports.large) return 'standard';
  if (width < viewports.extraLarge) return 'large';
  return 'extraLarge';
}

export function getScreenBreakpoint(width: number): ScreenBreakpoint {
  if (width >= 1440) return 'desktop';
  if (width >= 1024) return 'laptop';
  if (width >= 768) return 'tablet';
  return 'mobile';
}

export function getResponsiveLayout(width: number): ResponsiveLayoutMetrics {
  const breakpoint = getScreenBreakpoint(width);
  const isMobile = breakpoint === 'mobile';
  const isTablet = breakpoint === 'tablet';
  const isLaptop = breakpoint === 'laptop';
  const isDesktop = breakpoint === 'desktop';
  const isWide = !isMobile;

  const contentMaxWidth = isDesktop
    ? 1200
    : isLaptop
      ? 1040
      : isTablet
        ? 760
        : width;

  const narrowMaxWidth = isWide ? 720 : width;
  const gridColumns = width >= 1200 ? 3 : width >= 768 ? 2 : 1;
  const dishColumns = width >= 1024 ? 2 : 1;
  const horizontalPadding = isDesktop || isLaptop ? 24 : isTablet ? 20 : 16;

  return {
    breakpoint,
    isMobile,
    isTablet,
    isLaptop,
    isDesktop,
    isWide,
    contentMaxWidth,
    narrowMaxWidth,
    gridColumns,
    dishColumns,
    horizontalPadding,
  };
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
  const effectiveWidth = Math.min(screenWidth, 1200);
  const available = Math.max(effectiveWidth - horizontalPadding * 2, 260);
  if (screenWidth >= 1024) {
    return Math.round(Math.min(340, (available - 24) / 3));
  }
  if (screenWidth >= 768) {
    return Math.round(Math.min(320, (available - 12) / 2.2));
  }
  return Math.round(available * 0.78);
}
