import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';

import {
  BendingImage,
  BlueScribble,
  ColourStackCard,
  DynamicViewpointImage,
  FadeSweep,
  LogoCover,
  MaskedEdgeContainer,
  MaskedReveal,
} from '@/components/motion';
import { AppText } from '@/components/common';
import { useProfileStore } from '@/stores';
import {
  alphaBorders,
  blendingTokens,
  concentricPairs,
  darkPalette,
  getCardDepthStyle,
  getConcentricRadius,
  getPalette,
  lightPalette,
  visualEffectTokens,
} from '@/theme';

describe('Phase 16A.2 Visual Effects, Depth & Appearance Tokens', () => {
  beforeEach(() => {
    useProfileStore.getState().resetProfile();
  });

  it('computes concentric radius mathematically and clamps at zero', () => {
    expect(getConcentricRadius(20, 8)).toBe(12);
    expect(getConcentricRadius(16, 6)).toBe(10);
    expect(getConcentricRadius(8, 12)).toBe(0);
    expect(getConcentricRadius(9999, 4)).toBe(9999);
    expect(concentricPairs.heroCard.inner).toBe(12);
  });

  it('exposes layered dark palette and alpha borders without pure #000000 canvas', () => {
    expect(darkPalette.background.primary).toBe('#101114');
    expect(darkPalette.surface.card).toBe('#16181C');
    expect(darkPalette.surface.elevated).toBe('#1D2025');
    expect(darkPalette.surface.interactive).toBe('#252930');
    expect(alphaBorders.light.subtle).toBe('rgba(22, 25, 30, 0.06)');
    expect(alphaBorders.dark.default).toBe('rgba(255, 255, 255, 0.10)');
    expect(getPalette('dark').mode).toBe('dark');
    expect(getPalette('light')).toBe(lightPalette);
    expect(getCardDepthStyle('dark', 'card').borderWidth).toBe(1);
  });

  it('documents blending fallback honestly and exposes scribble blue tokens', () => {
    expect(blendingTokens.supportsNativeMultiply).toBe(false);
    expect(visualEffectTokens.blueScribble.primaryColor).toBe('#3975F5');
    expect(visualEffectTokens.blueScribble.highlightColor).toBe('#76A4FF');
    expect(visualEffectTokens.blueScribble.deepColor).toBe('#2454C6');
  });

  it('persists Light / Dark / System appearance preference in useProfileStore', () => {
    expect(useProfileStore.getState().profile.appearanceMode).toBe('light');
    useProfileStore.getState().setAppearanceMode('dark');
    expect(useProfileStore.getState().profile.appearanceMode).toBe('dark');
    useProfileStore.getState().setAppearanceMode('system');
    expect(useProfileStore.getState().profile.appearanceMode).toBe('system');
  });

  it('renders new Phase 16A.2 visual effect primitives cleanly', async () => {
    const { getByText } = await render(
      <>
        <LogoCover title="ZestFlow" subtitle="Campus Prototype" />
        <ColourStackCard tone="campus">
          <AppText variant="body">Campus Stack Content</AppText>
        </ColourStackCard>
        <MaskedEdgeContainer>
          <AppText variant="caption">Masked Edge Item</AppText>
        </MaskedEdgeContainer>
        <FadeSweep direction="bottom">
          <AppText variant="caption">Fade Sweep Text</AppText>
        </FadeSweep>
        <MaskedReveal visible direction="left">
          <AppText variant="caption">Directional Clip Reveal</AppText>
        </MaskedReveal>
        <BlueScribble variant="underline" />
        <BlueScribble variant="circle" />
        <BlueScribble variant="arrow" />
        <BlueScribble variant="sparkle" />
        <BendingImage uri={require('@/assets/images/food/dum-biryani.jpg')} />
        <DynamicViewpointImage uri={require('@/assets/images/food/dum-biryani.jpg')} />
      </>,
    );

    expect(getByText('ZestFlow')).toBeTruthy();
    expect(getByText('Campus Stack Content')).toBeTruthy();
    expect(getByText('Masked Edge Item')).toBeTruthy();
    expect(getByText('Fade Sweep Text')).toBeTruthy();
    expect(getByText('Directional Clip Reveal')).toBeTruthy();
  });
});
