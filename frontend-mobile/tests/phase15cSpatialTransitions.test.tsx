import { act, fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useSpatialTransitionStore } from '@/animations';
import { BottomSheet, SearchBar, SpatialTransitionOverlay } from '@/components';
import { useProfileStore } from '@/stores';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 393, height: 851 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

describe('Phase 15C: Spatial Continuity, Measured Transitions & BottomSheet Guards', () => {
  beforeEach(() => {
    useSpatialTransitionStore.getState().cancelTransition();
    useProfileStore.getState().resetProfile();
  });

  it('registers source and destination geometry and cleans up on completion or cancellation', () => {
    const store = useSpatialTransitionStore.getState();
    store.beginTransition('search-bar', { x: 16, y: 80, width: 360, height: 48, borderRadius: 12 });
    expect(useSpatialTransitionStore.getState().status).toBe('expanding');

    store.registerDestination('search-bar', { x: 56, y: 48, width: 300, height: 44, borderRadius: 12 });
    expect(useSpatialTransitionStore.getState().status).toBe('settling');

    store.completeTransition('search-bar');
    expect(useSpatialTransitionStore.getState().activeKey).toBeNull();
    expect(useSpatialTransitionStore.getState().status).toBe('idle');
  });

  it('ignores invalid/missing source geometry without leaving a stuck overlay', () => {
    const store = useSpatialTransitionStore.getState();
    store.beginTransition('search-bar', { x: 0, y: 0, width: 0, height: 0 });
    expect(useSpatialTransitionStore.getState().activeKey).toBeNull();
    expect(useSpatialTransitionStore.getState().status).toBe('idle');
  });

  it('renders SpatialTransitionOverlay only when active and bypasses when reduced motion is enabled', async () => {
    await act(async () => {
      useSpatialTransitionStore
        .getState()
        .beginTransition('search-bar', { x: 16, y: 80, width: 320, height: 48 }, { label: 'Search' });
    });

    const { queryByTestId } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <SpatialTransitionOverlay />
      </SafeAreaProvider>,
    );
    expect(queryByTestId('spatial-transition-overlay')).toBeTruthy();

    await act(async () => {
      useProfileStore.getState().updateProfile({ reducedMotionOverride: true });
    });
    expect(queryByTestId('spatial-transition-overlay')).toBeNull();
  });

  it('navigates immediately from SearchBar even when measureInWindow is unavailable', async () => {
    const onPress = jest.fn();
    const { getByRole } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <SearchBar readOnly onPress={onPress} placeholder="Search biryani" />
      </SafeAreaProvider>,
    );

    await fireEvent.press(getByRole('search'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('respects BottomSheet canDismiss guard against accidental backdrop dismissal', async () => {
    const onClose = jest.fn();
    const { getByLabelText, rerender } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <BottomSheet visible onClose={onClose} canDismiss={false} title="Confirming">
          <Text>Locked</Text>
        </BottomSheet>
      </SafeAreaProvider>,
    );

    await fireEvent.press(getByLabelText('Dismiss bottom sheet'));
    expect(onClose).not.toHaveBeenCalled();

    await rerender(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <BottomSheet visible onClose={onClose} canDismiss title="Ready">
          <Text>Unlocked</Text>
        </BottomSheet>
      </SafeAreaProvider>,
    );

    await fireEvent.press(getByLabelText('Dismiss bottom sheet'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
