import { useMemo } from 'react';
import { useColorScheme } from 'react-native';

import { useProfileStore } from '@/stores';
import {
  AppearanceMode,
  ResolvedThemeMode,
  alphaBorders,
  blendingTokens,
  concentricPairs,
  getCardDepthStyle,
  getConcentricRadius,
  getPalette,
  gradients,
  visualEffectTokens,
} from '@/theme';

export function useAppTheme() {
  const systemScheme = useColorScheme();
  const appearanceMode: AppearanceMode =
    useProfileStore((s) => s.profile.appearanceMode) ?? 'light';

  const mode: ResolvedThemeMode =
    appearanceMode === 'system'
      ? systemScheme === 'dark'
        ? 'dark'
        : 'light'
      : appearanceMode;

  return useMemo(
    () => ({
      mode,
      appearanceMode,
      isDark: mode === 'dark',
      palette: getPalette(mode),
      alphaBorders: alphaBorders[mode],
      concentricPairs,
      getConcentricRadius,
      getCardDepthStyle: (level?: 'flat' | 'card' | 'elevated' | 'floating') =>
        getCardDepthStyle(mode, level),
      gradients,
      blendingTokens,
      visualEffectTokens,
    }),
    [appearanceMode, mode],
  );
}
