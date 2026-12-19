import { useWindowDimensions } from 'react-native';

import { layout } from '@/theme';
import {
  getCarouselCardWidth,
  getResponsiveLayout,
  getViewportTier,
  scaleByWidth,
} from '@/utils';

export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const tier = getViewportTier(width);
  const metrics = getResponsiveLayout(width);

  return {
    width,
    height,
    tier,
    isCompact: tier === 'compact',
    ...metrics,
    scale: (size: number) => scaleByWidth(size, width),
    carouselCardWidth: getCarouselCardWidth(
      width,
      metrics.isWide ? metrics.horizontalPadding : layout.screenHorizontal,
    ),
  };
}
