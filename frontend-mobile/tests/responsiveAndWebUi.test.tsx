import { SafeAreaProvider } from 'react-native-safe-area-context';
import { render } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';

import { ResponsiveContainer, StickyActionBar } from '@/components';
import {
  getCarouselCardWidth,
  getResponsiveLayout,
  getScreenBreakpoint,
} from '@/utils';

describe('Responsive Layout & Web UI Optimization', () => {
  it('classifies mobile, tablet, laptop, and desktop breakpoints accurately', () => {
    expect(getScreenBreakpoint(360)).toBe('mobile');
    expect(getScreenBreakpoint(393)).toBe('mobile');
    expect(getScreenBreakpoint(430)).toBe('mobile');
    expect(getScreenBreakpoint(768)).toBe('tablet');
    expect(getScreenBreakpoint(820)).toBe('tablet');
    expect(getScreenBreakpoint(1024)).toBe('laptop');
    expect(getScreenBreakpoint(1280)).toBe('laptop');
    expect(getScreenBreakpoint(1366)).toBe('laptop');
    expect(getScreenBreakpoint(1440)).toBe('desktop');
    expect(getScreenBreakpoint(1920)).toBe('desktop');
  });

  it('computes constrained contentMaxWidth and multi-column grids for larger viewports', () => {
    const mobile = getResponsiveLayout(393);
    expect(mobile.isMobile).toBe(true);
    expect(mobile.isWide).toBe(false);
    expect(mobile.gridColumns).toBe(1);
    expect(mobile.contentMaxWidth).toBe(393);

    const tablet = getResponsiveLayout(768);
    expect(tablet.isTablet).toBe(true);
    expect(tablet.isWide).toBe(true);
    expect(tablet.gridColumns).toBe(2);
    expect(tablet.contentMaxWidth).toBe(760);

    const laptop = getResponsiveLayout(1366);
    expect(laptop.isLaptop).toBe(true);
    expect(laptop.gridColumns).toBe(3);
    expect(laptop.dishColumns).toBe(2);
    expect(laptop.contentMaxWidth).toBe(1040);

    const desktop = getResponsiveLayout(1920);
    expect(desktop.isDesktop).toBe(true);
    expect(desktop.gridColumns).toBe(3);
    expect(desktop.contentMaxWidth).toBe(1200);
  });

  it('scales carousel card widths without stretching on desktop', () => {
    const mobileCard = getCarouselCardWidth(393, 16);
    const desktopCard = getCarouselCardWidth(1920, 24);
    expect(mobileCard).toBeLessThan(393);
    expect(desktopCard).toBeLessThanOrEqual(340);
  });

  it('renders ResponsiveContainer and StickyActionBar cleanly', async () => {
    const { getByText, getByTestId } = await render(
      <SafeAreaProvider initialMetrics={{
        frame: { x: 0, y: 0, width: 393, height: 844 },
        insets: { top: 0, right: 0, bottom: 0, left: 0 },
      }}>
        <ResponsiveContainer>
          <Text>Centered Content</Text>
        </ResponsiveContainer>
        <StickyActionBar
          primaryLabel="Proceed"
          onPrimaryPress={jest.fn()}
          priceLabel="₹250"
        />
      </SafeAreaProvider>,
    );

    expect(getByText('Centered Content')).toBeTruthy();
    expect(getByTestId('sticky-action-bar')).toBeTruthy();
  });
});
