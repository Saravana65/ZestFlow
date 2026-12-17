import { act, fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import MotionLabScreen from '@/app/showcase/motion-lab';
import {
  AnimatedFavouriteButton,
  AnimatedSegmentedControl,
  HoldToConfirmButton,
  MorphingProgressButton,
  OriginAwareMenu,
  SkeletonHandoff,
  SquashToggle,
} from '@/components';
import { useFavoritesStore, useProfileStore } from '@/stores';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 393, height: 851 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

describe('Phase 15: Motion Design System & Microinteractions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useFavoritesStore.getState().clearFavorites();
    useProfileStore.getState().resetProfile();
  });

  it('synchronizes SquashToggle state and respects reduced motion', async () => {
    const onChange = jest.fn();
    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <SquashToggle
          value={false}
          onValueChange={onChange}
          accessibilityLabel="Pure Veg Filter"
          forceReducedMotion
          testID="test-squash"
        />
      </SafeAreaProvider>,
    );

    await fireEvent.press(getByTestId('test-squash'));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('cancels HoldToConfirmButton on early release, fires once on full hold, and supports accessible tap-twice alternative', async () => {
    jest.useFakeTimers();
    try {
      const onConfirm = jest.fn();
      const { getByTestId } = await render(
        <SafeAreaProvider initialMetrics={initialMetrics}>
          <HoldToConfirmButton
            label="Cancel Order"
            holdDurationMs={800}
            onConfirm={onConfirm}
            testID="test-hold"
          />
        </SafeAreaProvider>,
      );

      // Early release before 800ms -> cancelled
      await fireEvent(getByTestId('test-hold'), 'pressIn');
      await act(async () => {
        jest.advanceTimersByTime(300);
      });
      await fireEvent(getByTestId('test-hold'), 'pressOut');
      await act(async () => {
        jest.advanceTimersByTime(700);
      });
      expect(onConfirm).not.toHaveBeenCalled();

      // Full hold -> fires once
      await fireEvent(getByTestId('test-hold'), 'pressIn');
      await act(async () => {
        jest.advanceTimersByTime(850);
      });
      expect(onConfirm).toHaveBeenCalledTimes(1);

      // Duplicate hold does not fire again
      await fireEvent(getByTestId('test-hold'), 'pressIn');
      await act(async () => {
        jest.advanceTimersByTime(850);
      });
      expect(onConfirm).toHaveBeenCalledTimes(1);

      // Accessible tap-twice alternative
      const onAltConfirm = jest.fn();
      const altRender = await render(
        <SafeAreaProvider initialMetrics={initialMetrics}>
          <HoldToConfirmButton
            label="Reset Data"
            onConfirm={onAltConfirm}
            testID="test-hold-alt"
          />
        </SafeAreaProvider>,
      );
      await fireEvent.press(altRender.getByTestId('test-hold-alt-accessible-alt'));
      expect(onAltConfirm).not.toHaveBeenCalled();
      await fireEvent.press(altRender.getByTestId('test-hold-alt-accessible-alt'));
      expect(onAltConfirm).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('transitions MorphingProgressButton and blocks taps while processing', async () => {
    const onPress = jest.fn();
    const { getByTestId, rerender } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <MorphingProgressButton label="Submit" state="idle" onPress={onPress} testID="morph-btn" />
      </SafeAreaProvider>,
    );

    await fireEvent.press(getByTestId('morph-btn'));
    expect(onPress).toHaveBeenCalledTimes(1);

    await rerender(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <MorphingProgressButton label="Submit" state="processing" onPress={onPress} testID="morph-btn" />
      </SafeAreaProvider>,
    );
    await fireEvent.press(getByTestId('morph-btn'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('switches AnimatedSegmentedControl options and handles OriginAwareMenu selection/dismissal', async () => {
    const onSelectSeg = jest.fn();
    const onSelectMenu = jest.fn();
    const onCloseMenu = jest.fn();

    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <AnimatedSegmentedControl
          options={[
            { key: 'a', label: 'Standard' },
            { key: 'b', label: 'Campus Pool' },
          ]}
          selectedKey="a"
          onSelect={onSelectSeg}
          testIDPrefix="seg"
        />
        <OriginAwareMenu
          visible
          anchor={{ x: 200, y: 100, width: 100, height: 40 }}
          options={[
            { id: 'opt1', label: 'Rating' },
            { id: 'opt2', label: 'ETA' },
          ]}
          onSelect={onSelectMenu}
          onClose={onCloseMenu}
        />
      </SafeAreaProvider>,
    );

    await fireEvent.press(getByTestId('seg-b'));
    expect(onSelectSeg).toHaveBeenCalledWith('b');

    await fireEvent.press(getByTestId('origin-menu-item-opt2'));
    expect(onSelectMenu).toHaveBeenCalledWith('opt2');
    expect(onCloseMenu).toHaveBeenCalled();
  });

  it('synchronizes AnimatedFavouriteButton with useFavoritesStore and toggles SkeletonHandoff', async () => {
    const { getByTestId, rerender } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <AnimatedFavouriteButton
          isFavorite={useFavoritesStore.getState().isFavorite('rest-1')}
          onToggle={() => useFavoritesStore.getState().toggleFavorite('rest-1')}
          accessibilityLabel="Favourite rest-1"
          testID="fav-btn"
        />
        <SkeletonHandoff loading skeletonHeight={60}>
          <Text>Loaded Content</Text>
        </SkeletonHandoff>
      </SafeAreaProvider>,
    );

    expect(getByTestId('skeleton-handoff-loading')).toBeTruthy();
    await fireEvent.press(getByTestId('fav-btn'));
    expect(useFavoritesStore.getState().isFavorite('rest-1')).toBe(true);

    await rerender(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <AnimatedFavouriteButton
          isFavorite={useFavoritesStore.getState().isFavorite('rest-1')}
          onToggle={() => useFavoritesStore.getState().toggleFavorite('rest-1')}
          accessibilityLabel="Favourite rest-1"
          testID="fav-btn"
        />
        <SkeletonHandoff loading={false} skeletonHeight={60}>
          <Text>Loaded Content</Text>
        </SkeletonHandoff>
      </SafeAreaProvider>,
    );
    expect(getByTestId('skeleton-handoff-content')).toBeTruthy();
  });

  it('renders MotionLabScreen and toggles reduced-motion mode', async () => {
    const { getByTestId, getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <MotionLabScreen />
      </SafeAreaProvider>,
    );

    expect(getByText('Motion Lab (Internal)')).toBeTruthy();
    await fireEvent.press(getByTestId('motion-lab-reduced-toggle'));
    expect(getByText('Mode: Reduced Motion')).toBeTruthy();
    await fireEvent.press(getByTestId('motion-lab-reset'));
  });
});
