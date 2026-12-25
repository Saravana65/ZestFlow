import { render } from '@testing-library/react-native';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppButton, AppText, BottomSheet, FoodImage } from '@/components';
import { demoDiscoveryCategories, IMAGE_REGISTRY, resolveRepresentativeAsset } from '@/data';
import {
  bottomSheetTokens,
  colors,
  fontFamilies,
  iconFamily,
  iconPairings,
  touchTargets,
  typographyVariants,
} from '@/theme';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 393, height: 851 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

describe('Phase 15A: Visual Refinement, Typography & Photography', () => {
  it('exposes Inter font families, tabular-nums variants, and modular layout/icon tokens', () => {
    expect(fontFamilies.regular).toContain('Inter_400Regular');
    expect(fontFamilies.semibold).toContain('Inter_600SemiBold');
    expect(typographyVariants.price.fontVariant).toEqual(['tabular-nums']);
    expect(typographyVariants.etaDisplay.fontVariant).toEqual(['tabular-nums']);
    expect(colors.background.secondary).toBe('#F5F5F7');
    expect(colors.border.subtle).toBe('#E8E8EB');
    expect(touchTargets.minSize).toBe(48);
    expect(bottomSheetTokens.borderRadius).toBe(24);
    expect(iconFamily).toBe('Ionicons');
    expect(iconPairings.homeTab.active).toBe('home');
  });

  it('registers all 19 category photographs and resolves cuisine-appropriate assets', () => {
    const withPhotos = demoDiscoveryCategories.filter((c) => Boolean(c.imageUrl));
    expect(withPhotos.length).toBe(19);
    expect(Object.keys(IMAGE_REGISTRY).length).toBeGreaterThanOrEqual(24);
    expect(resolveRepresentativeAsset('North Indian')).toBe(IMAGE_REGISTRY['img-cat-north-indian'].asset);
    expect(resolveRepresentativeAsset('Punjabi')).toBe(IMAGE_REGISTRY['img-cat-punjabi'].asset);
    expect(resolveRepresentativeAsset('Pasta')).toBe(IMAGE_REGISTRY['img-cat-pasta'].asset);
  });

  it('renders AppText with tabularNums, AppButton with Fitts hitSlop, FoodImage fallback, and BottomSheet', async () => {
    const { getByText, getByLabelText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <AppText variant="price" tabularNums>
          ₹249
        </AppText>
        <AppButton label="Apply" size="sm" onPress={jest.fn()} />
        <FoodImage uri="" accessibilityLabel="Fallback dish" />
        <BottomSheet visible onClose={jest.fn()} title="Filters">
          <AppText>Sheet Body</AppText>
        </BottomSheet>
      </SafeAreaProvider>,
    );

    expect(getByText('₹249')).toBeTruthy();
    expect(getByLabelText('Apply')).toBeTruthy();
    expect(getByLabelText('Fallback dish')).toBeTruthy();
    expect(getByText('Filters')).toBeTruthy();
  });
});
