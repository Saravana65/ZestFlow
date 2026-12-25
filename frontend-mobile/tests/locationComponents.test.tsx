import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  CampusLocationCard,
  CurrentLocationButton,
  LocationConfirmationSheet,
  LocationHeader,
  LocationResultCard,
  LocationSearchBar,
} from '@/components';
import { demoRepository } from '@/services';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 393, height: 851 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

describe('Phase 2: Location UI Components', () => {
  it('renders LocationHeader, LocationSearchBar, CurrentLocationButton, and CampusLocationCard', async () => {
    const loc = demoRepository.getCampusLocations()[0];
    const onSearchChange = jest.fn();
    const onUseCurrent = jest.fn();
    const onSelect = jest.fn();

    const { getByText, getByPlaceholderText } = await render(
      <>
        <LocationHeader title="Select a delivery location" subtitle="Demo campus" />
        <LocationSearchBar
          value="Hostel"
          onChangeText={onSearchChange}
          placeholder="Search campus gate"
        />
        <CurrentLocationButton
          permissionStatus="denied"
          statusMessage="Permission denied. Choose manually."
          onPress={onUseCurrent}
        />
        <CampusLocationCard location={loc} onPress={onSelect} />
        <LocationResultCard location={loc} onSelect={onSelect} />
      </>,
    );

    expect(getByText('Select a delivery location')).toBeTruthy();
    expect(getByPlaceholderText('Search campus gate')).toBeTruthy();
    expect(getByText('Permission denied. Choose manually.')).toBeTruthy();

    await fireEvent.press(getByText('Use my current location'));
    expect(onUseCurrent).toHaveBeenCalledTimes(1);
  });

  it('renders LocationConfirmationSheet and confirms selected location', async () => {
    const loc = demoRepository.getCampusLocations()[1];
    const onConfirm = jest.fn();
    const onChange = jest.fn();

    const { getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <LocationConfirmationSheet
          visible
          location={loc}
          onClose={jest.fn()}
          onChangeLocation={onChange}
          onConfirm={onConfirm}
        />
      </SafeAreaProvider>,
    );

    expect(getByText('Confirm Delivery Location')).toBeTruthy();
    expect(getByText(loc.label)).toBeTruthy();

    await fireEvent.press(getByText('Confirm Location'));
    expect(onConfirm).toHaveBeenCalledWith(loc);

    await fireEvent.press(getByText('Change Location'));
    expect(onChange).toHaveBeenCalledTimes(1);
  }, 15000);
});
