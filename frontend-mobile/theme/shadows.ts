import { Platform, ViewStyle } from 'react-native';

/**
 * Cross-platform elevation and shadow tokens.
 * Prioritizes crisp Android elevation while preserving subtle iOS shadow depth.
 */
export const shadows: Record<'none' | 'sm' | 'card' | 'md' | 'lg' | 'floating', ViewStyle> = {
  none: {
    elevation: 0,
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
  },
  sm: {
    elevation: 2,
    shadowColor: '#02060C',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
  },
  card: {
    elevation: 3,
    shadowColor: '#02060C',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
  },
  md: {
    elevation: 5,
    shadowColor: '#02060C',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  lg: {
    elevation: 8,
    shadowColor: '#02060C',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
  },
  floating: {
    elevation: Platform.OS === 'android' ? 10 : 12,
    shadowColor: '#02060C',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
  },
};

export type ShadowLevel = keyof typeof shadows;
