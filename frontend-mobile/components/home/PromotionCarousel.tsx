import React, { useEffect, useRef, useState } from 'react';
import { FlatList, NativeScrollEvent, NativeSyntheticEvent, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { AnimatedPressable, AppText } from '@/components/common';
import { BendingImage, MaskedEdgeContainer, VelocityTiltCard } from '@/components/motion';
import { useAppTheme, useResponsive } from '@/hooks';
import { PromotionBanner } from '@/models';
import { colors, imageAspectRatios, layout, radius, spacing } from '@/theme';

export interface PromotionCarouselProps {
  promotions: PromotionBanner[];
  isActive?: boolean;
  onBannerPress?: (banner: PromotionBanner) => void;
}

export function PromotionCarousel({
  promotions,
  isActive = true,
  onBannerPress,
}: PromotionCarouselProps) {
  const { width, isWide, contentMaxWidth } = useResponsive();
  const { palette } = useAppTheme();
  const reducedMotion = useReducedMotion();
  const listRef = useRef<FlatList<PromotionBanner>>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [userInteracting, setUserInteracting] = useState(false);

  const availableWidth = isWide ? Math.min(width, contentMaxWidth) : width;
  const cardWidth = Math.max(availableWidth - layout.screenHorizontal * 2, 280);
  const bannerAspectRatio = isWide ? Math.max(imageAspectRatios.banner, cardWidth / 320) : imageAspectRatios.banner;
  const snapInterval = cardWidth + spacing.md;

  useEffect(() => {
    if (!isActive || userInteracting || reducedMotion || promotions.length <= 1) {
      return;
    }

    const timer = setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % promotions.length;
        listRef.current?.scrollToOffset({
          offset: next * snapInterval,
          animated: true,
        });
        return next;
      });
    }, 4000);

    return () => clearInterval(timer);
  }, [isActive, promotions.length, reducedMotion, snapInterval, userInteracting]);

  if (promotions.length === 0) return null;

  const handleMomentumEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    const nextIndex = Math.round(offsetX / snapInterval);
    setActiveIndex(Math.min(Math.max(nextIndex, 0), promotions.length - 1));
    setUserInteracting(false);
  };

  return (
    <View style={styles.wrapper}>
      <MaskedEdgeContainer fadeWidth={20}>
        <FlatList
          ref={listRef}
          data={promotions}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={snapInterval}
          decelerationRate="fast"
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          onScrollBeginDrag={() => setUserInteracting(true)}
          onMomentumScrollEnd={handleMomentumEnd}
          renderItem={({ item }) => (
            <VelocityTiltCard style={{ width: cardWidth, marginRight: spacing.md }}>
              <AnimatedPressable
                onPress={() => onBannerPress?.(item)}
                hapticFeedback
                accessibilityRole="button"
                accessibilityLabel={`${item.title}. ${item.subtitle}`}
              >
                <BendingImage
                  uri={item.imageSource}
                  aspectRatio={bannerAspectRatio}
                  borderRadius={radius.lg}
                  curveColor={palette.background.primary}
                  curveHeight={10}
                  showBottomScrim
                  accessibilityLabel={item.title}
                >
                  <View style={styles.bannerOverlay}>
                    <View style={styles.tagPill}>
                      <AppText variant="overline" color={colors.text.inverse}>
                    {item.tag}
                  </AppText>
                </View>

                <View style={styles.bottomContent}>
                  <AppText variant="h2" color={colors.text.inverse} numberOfLines={1}>
                    {item.title}
                  </AppText>
                  <AppText variant="caption" color={colors.brand.primaryTint} numberOfLines={1}>
                    {item.subtitle}
                  </AppText>
                  <View style={styles.ctaPill}>
                    <AppText variant="badge" color={colors.text.inverse}>
                      {item.ctaLabel.toUpperCase()}
                    </AppText>
                  </View>
                </View>
              </View>
            </BendingImage>
            </AnimatedPressable>
          </VelocityTiltCard>
        )}
        />
      </MaskedEdgeContainer>

      {promotions.length > 1 ? (
        <View style={styles.dotsRow}>
          {promotions.map((item, idx) => (
            <View
              key={item.id}
              style={[styles.dot, idx === activeIndex && styles.dotActive]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.sm,
  },
  listContent: {
    paddingHorizontal: layout.screenHorizontal,
  },
  bannerOverlay: {
    flex: 1,
    justifyContent: 'space-between',
    padding: spacing.base,
  },
  tagPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(22, 25, 30, 0.65)',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.xs,
  },
  bottomContent: {
    gap: spacing.xxs,
  },
  ctaPill: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
    backgroundColor: colors.brand.primary,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.border.default,
  },
  dotActive: {
    width: 18,
    backgroundColor: colors.brand.primary,
  },
});
