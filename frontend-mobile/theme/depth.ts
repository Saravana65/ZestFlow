import { Platform, ViewStyle } from 'react-native';

import { ResolvedThemeMode, alphaBorders } from './appearance';

/**
 * Mode-aware depth & rim-light elevation tokens.
 * Dark mode uses crisp 1px alpha rim borders paired with layered surface contrast
 * rather than muddy drop shadows.
 */
export function getCardDepthStyle(
  mode: ResolvedThemeMode,
  level: 'flat' | 'card' | 'elevated' | 'floating' = 'card',
): ViewStyle {
  const borders = alphaBorders[mode];

  if (mode === 'dark') {
    switch (level) {
      case 'flat':
        return {
          borderWidth: 1,
          borderColor: borders.subtle,
        };
      case 'elevated':
        return {
          borderWidth: 1,
          borderColor: borders.strong,
          elevation: Platform.OS === 'android' ? 4 : 0,
        };
      case 'floating':
        return {
          borderWidth: 1,
          borderColor: borders.strong,
          elevation: Platform.OS === 'android' ? 8 : 0,
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.45,
          shadowRadius: 18,
        };
      case 'card':
      default:
        return {
          borderWidth: 1,
          borderColor: borders.default,
          elevation: Platform.OS === 'android' ? 2 : 0,
        };
    }
  }

  switch (level) {
    case 'flat':
      return {
        borderWidth: 1,
        borderColor: borders.subtle,
      };
    case 'elevated':
      return {
        borderWidth: 1,
        borderColor: borders.default,
        elevation: 4,
        shadowColor: '#02060C',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
      };
    case 'floating':
      return {
        borderWidth: 1,
        borderColor: borders.default,
        elevation: Platform.OS === 'android' ? 10 : 12,
        shadowColor: '#02060C',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.14,
        shadowRadius: 20,
      };
    case 'card':
    default:
      return {
        borderWidth: 1,
        borderColor: borders.subtle,
        elevation: 2,
        shadowColor: '#02060C',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
      };
  }
}
