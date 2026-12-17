import { useWindowDimensions } from 'react-native';

import { layout } from '@/theme';
import { getCarouselCardWidth, getViewportTier, scaleByWidth } from '@/utils';

export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const tier = getViewportTier(width);

  return {
    width,
    height,
    tier,
    isCompact: tier === 'compact',
    scale: (size: number) => scaleByWidth(size, width),
    carouselCardWidth: getCarouselCardWidth(width, layout.screenHorizontal),
  };
}
