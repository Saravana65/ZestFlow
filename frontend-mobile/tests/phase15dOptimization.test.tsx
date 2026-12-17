import { render } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import MotionLabScreen from '@/app/showcase/motion-lab';
import { ElasticScrollContainer } from '@/components';
import { IMAGE_REGISTRY_LIST } from '@/data';
import { colors } from '@/theme';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 393, height: 851 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const rgb = [0, 2, 4].map((idx) => {
    const c = parseInt(clean.slice(idx, idx + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function contrastRatio(fg: string, bg: string): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('Phase 15D: Accessibility Contrast, Asset Integrity & Motion Lab', () => {
  it('meets WCAG AA 4.5:1 contrast for primary, secondary, tertiary, and muted text on white', () => {
    expect(contrastRatio(colors.text.primary, colors.background.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors.text.secondary, colors.background.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors.text.tertiary, colors.background.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors.text.muted, colors.background.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors.status.successDark, colors.background.primary)).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps all IMAGE_REGISTRY entries valid after asset compression', () => {
    expect(IMAGE_REGISTRY_LIST.length).toBeGreaterThanOrEqual(24);
    for (const entry of IMAGE_REGISTRY_LIST) {
      expect(entry.asset).toBeDefined();
      expect(entry.isIllustrative).toBe(true);
    }
  });

  it('renders ElasticScrollContainer with reduced motion and AnimatedNumber inside MotionLabScreen', async () => {
    const { getByTestId, getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ElasticScrollContainer direction="horizontal" forceReducedMotion>
          <Text>Elastic Item</Text>
        </ElasticScrollContainer>
        <MotionLabScreen />
      </SafeAreaProvider>,
    );

    expect(getByText('Elastic Item')).toBeTruthy();
    expect(getByTestId('motion-lab-number')).toBeTruthy();
    expect(getByText('₹249')).toBeTruthy();
  });
});
