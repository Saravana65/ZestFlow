import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  BadgePill,
  StaggeredRow,
  StickyActionBar,
  UndoSnackbar,
} from '@/components';
import { getSynonymsForTerm } from '@/data/searchSynonyms';
import {
  easings,
  interactionScales,
  motionDurations,
  popoverScales,
  springs,
} from '@/theme';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 393, height: 851 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

describe('Phase 15E: Advanced UX Principles & Premium Motion Rules', () => {
  it('enforces Phase 15E motion tokens (0.95 popover start, shorter exit, 0.97 press, critically damped everyday spring)', () => {
    expect(popoverScales.initial).toBe(0.95);
    expect(popoverScales.final).toBe(1);
    expect(motionDurations.popoverExit).toBeLessThan(motionDurations.popoverEnter);
    expect(interactionScales.pressDown).toBe(0.97);
    expect(springs.everyday.overshootClamping).toBe(true);
    expect(easings.easeInOut).toBeDefined();
  });

  it('supports forgiving search synonyms for common typos and regional variants', () => {
    expect(getSynonymsForTerm('birani')).toContain('biryani');
    expect(getSynonymsForTerm('dosai')).toContain('dosa');
    expect(getSynonymsForTerm('burgr')).toContain('burger');
    expect(getSynonymsForTerm('piza')).toContain('pizza');
    expect(getSynonymsForTerm('shwarma')).toContain('shawarma');
  });

  it('renders StickyActionBar, BadgePill, StaggeredRow, and UndoSnackbar with working Undo callback', async () => {
    const onPrimary = jest.fn();
    const onUndo = jest.fn();
    const onDismiss = jest.fn();

    const { getByText, getByTestId } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <BadgePill kind="SALE" />
        <BadgePill kind="BESTSELLER" />
        <StaggeredRow index={0}>
          <Text>Row 0</Text>
        </StaggeredRow>
        <StickyActionBar
          primaryLabel="Continue to Checkout"
          priceLabel="₹249"
          subtitle="2 items"
          onPrimaryPress={onPrimary}
        />
        <UndoSnackbar
          visible
          message="Item removed from cart."
          onUndo={onUndo}
          onDismiss={onDismiss}
          testID="test-undo"
        />
      </SafeAreaProvider>,
    );

    expect(getByText('SALE')).toBeTruthy();
    expect(getByText('BESTSELLER')).toBeTruthy();
    expect(getByText('₹249')).toBeTruthy();

    await fireEvent.press(getByText('Continue to Checkout'));
    expect(onPrimary).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByTestId('test-undo-action'));
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
