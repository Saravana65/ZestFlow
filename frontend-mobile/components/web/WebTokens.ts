import { Platform, ViewStyle } from 'react-native';

/**
 * Web-only layout breakpoints and Swiggy-inspired desktop design tokens.
 * Isolated from native Android/iOS bundles via *.web.tsx resolution.
 */
export const webBreakpoints = {
  mobile: 0,
  tablet: 640,
  smallDesktop: 900,
  desktop: 1024,
  wide: 1280,
} as const;

export const webLayout = {
  headerHeight: 80,
  mobileHeaderHeight: 64,
  maxWidthWide: 1240,
  maxWidthStandard: 1120,
  maxWidthNarrow: 960,
  gutterDesktop: 32,
  gutterTablet: 24,
  gutterMobile: 16,
} as const;

export function getWebHorizontalPadding(width: number): number {
  if (width >= webBreakpoints.desktop) return webLayout.gutterDesktop;
  if (width >= webBreakpoints.tablet) return webLayout.gutterTablet;
  return webLayout.gutterMobile;
}

export function getRestaurantGridColumns(width: number): number {
  if (width >= 1180) return 4;
  if (width >= 860) return 3;
  if (width >= 560) return 2;
  return 1;
}

export function getOrderGridColumns(width: number): number {
  if (width >= 900) return 2;
  return 1;
}

/**
 * Smooth CSS transitions and hover elevation for React Native Web only.
 * Returns empty object on native platforms so Android/iOS remain untouched.
 */
export function webTransition(properties = 'transform, box-shadow, background-color, border-color, opacity', durationMs = 180): ViewStyle {
  if (Platform.OS !== 'web') return {};
  return {
    // @ts-expect-error React Native Web supports CSS transition properties
    transitionProperty: properties,
    transitionDuration: `${durationMs}ms`,
    transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
    cursor: 'pointer',
  };
}

export const webShadows = {
  header: Platform.select({
    web: {
      boxShadow: '0 4px 20px rgba(2, 6, 12, 0.06)',
    },
    default: {},
  }),
  card: Platform.select({
    web: {
      boxShadow: '0 2px 12px rgba(2, 6, 12, 0.05)',
    },
    default: {},
  }),
  cardHover: Platform.select({
    web: {
      boxShadow: '0 14px 32px rgba(2, 6, 12, 0.12)',
    },
    default: {},
  }),
  stickyPanel: Platform.select({
    web: {
      boxShadow: '0 6px 24px rgba(2, 6, 12, 0.08)',
    },
    default: {},
  }),
} as const;
