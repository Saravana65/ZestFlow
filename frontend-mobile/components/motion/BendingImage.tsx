import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { FoodImage } from '@/components/food/FoodImage';
import { useAppTheme } from '@/hooks/useAppTheme';
import { ImageAssetSource } from '@/models';

export interface BendingImageProps {
  uri: ImageAssetSource;
  aspectRatio?: number;
  borderRadius?: number;
  curveColor?: string;
  curveHeight?: number;
  showBottomScrim?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/**
 * Frames promotional or hero food photography with a clean curved bottom arc
 * boundary, creating visual softness without distorting food proportions.
 */
export function BendingImage({
  uri,
  aspectRatio = 16 / 9,
  borderRadius = 20,
  curveColor,
  curveHeight = 14,
  showBottomScrim = true,
  accessibilityLabel,
  style,
  children,
}: BendingImageProps) {
  const { palette } = useAppTheme();
  const arcColor = curveColor ?? palette.surface.card;

  return (
    <View style={[styles.container, { borderRadius }, style]}>
      <FoodImage
        uri={uri}
        aspectRatio={aspectRatio}
        borderRadius={borderRadius}
        showBottomScrim={showBottomScrim}
        accessibilityLabel={accessibilityLabel}
      />
      {children ? <View style={StyleSheet.absoluteFill}>{children}</View> : null}
      <View
        pointerEvents="none"
        style={[
          styles.bottomArc,
          {
            height: curveHeight * 2,
            bottom: -curveHeight,
            backgroundColor: arcColor,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    position: 'relative',
  },
  bottomArc: {
    position: 'absolute',
    left: '-8%',
    right: '-8%',
    borderTopLeftRadius: 999,
    borderTopRightRadius: 999,
  },
});
