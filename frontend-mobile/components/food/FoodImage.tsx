import { Image, ImageContentFit } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { useImageLoadTransition } from '@/animations';
import { ImageAssetSource } from '@/models';
import { colors, imageAspectRatios, radius } from '@/theme';

const LOCAL_FALLBACK_IMAGE = require('@/assets/images/food/dum-biryani.jpg');

export interface FoodImageProps {
  uri: ImageAssetSource;
  aspectRatio?: number;
  borderRadius?: number;
  contentFit?: ImageContentFit;
  showBottomScrim?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  children?: React.ReactNode;
}

export function FoodImage({
  uri,
  aspectRatio = imageAspectRatios.foodCard,
  borderRadius = radius.lg,
  contentFit = 'cover',
  showBottomScrim = false,
  style,
  accessibilityLabel,
  children,
}: FoodImageProps) {
  const { animatedStyle, onLoadEnd } = useImageLoadTransition();
  const [hasError, setHasError] = useState(false);

  const resolvedSource = hasError
    ? LOCAL_FALLBACK_IMAGE
    : typeof uri === 'string'
      ? uri.trim().length > 0
        ? { uri }
        : LOCAL_FALLBACK_IMAGE
      : uri ?? LOCAL_FALLBACK_IMAGE;

  return (
    <View
      style={[
        styles.container,
        { aspectRatio, borderRadius },
        style,
      ]}
    >
      <Animated.View style={[styles.imageWrap, animatedStyle]}>
        <Image
          source={resolvedSource}
          contentFit={contentFit}
          transition={200}
          cachePolicy="memory-disk"
          onLoadEnd={onLoadEnd}
          onError={() => {
            if (!hasError) setHasError(true);
          }}
          accessibilityLabel={accessibilityLabel}
          style={styles.image}
        />
      </Animated.View>

      {showBottomScrim ? (
        <LinearGradient
          colors={[colors.surface.scrimTop, colors.surface.scrimBottom]}
          locations={[0.42, 1]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      ) : null}

      {children ? <View style={styles.overlaySlot}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    backgroundColor: colors.surface.skeleton,
    position: 'relative',
  },
  imageWrap: {
    width: '100%',
    height: '100%',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  overlaySlot: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'space-between',
  },
});
