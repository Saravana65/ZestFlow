import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  AppButton,
  AppText,
  BottomSheet,
  FoodImage,
  IconButton,
  OfferBadge,
  QuantitySelector,
  RatingBadge,
  RestaurantCard,
  ScreenContainer,
  SearchBar,
  SectionHeader,
  SkeletonLoader,
} from '@/components';
import { useResponsive } from '@/hooks';
import { demoRepository } from '@/services';
import { useCartStore } from '@/stores';
import { colors, iconSizes, imageAspectRatios, radius, spacing } from '@/theme';

const COLOR_SWATCHES = [
  { label: 'Brand Primary', hex: colors.brand.primary },
  { label: 'Brand Dark', hex: colors.brand.primaryDark },
  { label: 'Secondary', hex: colors.brand.secondary },
  { label: 'Accent Blue', hex: colors.brand.accentBlue },
  { label: 'Success', hex: colors.status.success },
  { label: 'Error', hex: colors.status.error },
];

export default function ComponentShowcaseScreen() {
  const { width, tier } = useResponsive();
  const [searchValue, setSearchValue] = useState('');
  const [sheetVisible, setSheetVisible] = useState(false);

  const restaurants = demoRepository.getRestaurants();
  const demoItem = demoRepository.getFoodItems()[0];
  const { addItem, incrementItem, decrementItem, getItemQuantity, getTotalItems } =
    useCartStore();

  const itemQty = getItemQuantity(demoItem.id);

  return (
    <ScreenContainer scrollable backgroundColor={colors.background.secondary}>
      <View style={styles.topBar}>
        <IconButton
          icon={<Ionicons name="arrow-back" size={iconSizes.md} color={colors.text.primary} />}
          accessibilityLabel="Go back"
          onPress={() => router.back()}
        />
        <View style={styles.topTitleWrap}>
          <AppText variant="h3" numberOfLines={1}>
            Design System Showcase
          </AppText>
          <AppText variant="caption" color={colors.text.tertiary}>
            Viewport: {Math.round(width)}dp ({tier})
          </AppText>
        </View>
      </View>

      <View style={styles.sectionCard}>
        <SectionHeader title="1. Colour Tokens" subtitle="Centralized theme/colors.ts" />
        <View style={styles.swatchGrid}>
          {COLOR_SWATCHES.map((swatch) => (
            <View key={swatch.label} style={styles.swatchItem}>
              <View style={[styles.swatchBox, { backgroundColor: swatch.hex }]} />
              <AppText variant="captionBold" numberOfLines={1}>
                {swatch.label}
              </AppText>
              <AppText variant="caption" color={colors.text.tertiary}>
                {swatch.hex}
              </AppText>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.sectionCard}>
        <SectionHeader title="2. Typography Scale" subtitle="theme/typography.ts" />
        <AppText variant="h1">H1 Heading (24sp)</AppText>
        <AppText variant="h2">H2 Heading (20sp)</AppText>
        <AppText variant="h3">H3 Heading (18sp)</AppText>
        <AppText variant="title">Title (16sp Bold)</AppText>
        <AppText variant="subtitle">Subtitle (14sp Semibold)</AppText>
        <AppText variant="body">Body text (14sp Regular) — crisp readability.</AppText>
        <AppText variant="caption" color={colors.text.tertiary}>
          Caption text (12sp) • Overline below
        </AppText>
        <AppText variant="overline" color={colors.brand.primary}>
          OVERLINE LABEL
        </AppText>
      </View>

      <View style={styles.sectionCard}>
        <SectionHeader title="3. Buttons & IconButtons" subtitle="Press-scale + Haptics" />
        <View style={styles.rowWrap}>
          <AppButton label="Primary" variant="primary" onPress={() => {}} />
          <AppButton label="Secondary" variant="secondary" onPress={() => {}} />
          <AppButton label="Outline" variant="outline" onPress={() => {}} />
          <AppButton label="Ghost" variant="ghost" onPress={() => {}} />
          <AppButton label="Loading" loading onPress={() => {}} />
        </View>
        <View style={styles.rowWrap}>
          <IconButton
            icon={<Ionicons name="heart-outline" size={iconSizes.md} color={colors.text.primary} />}
            accessibilityLabel="Favorite"
            variant="surface"
            onPress={() => {}}
          />
          <IconButton
            icon={<Ionicons name="sparkles" size={iconSizes.md} color={colors.brand.primary} />}
            accessibilityLabel="Deals"
            variant="tinted"
            onPress={() => {}}
          />
          <IconButton
            icon={<Ionicons name="share-outline" size={iconSizes.md} color={colors.text.secondary} />}
            accessibilityLabel="Share"
            variant="ghost"
            onPress={() => {}}
          />
        </View>
      </View>

      <View style={styles.sectionCard}>
        <SectionHeader title="4. SearchBar & Badges" subtitle="Navigation & Food metadata" />
        <SearchBar
          value={searchValue}
          onChangeText={setSearchValue}
          onVoicePress={() => setSheetVisible(true)}
        />
        <View style={styles.rowWrap}>
          <RatingBadge rating={4.5} countLabel="1.2K+" />
          <RatingBadge rating={3.6} countLabel="140" compact />
          <OfferBadge label="50% OFF UPTO ₹100" variant="inline" />
        </View>
      </View>

      <View style={styles.sectionCard}>
        <SectionHeader title="5. FoodImage & QuantitySelector" subtitle="Zustand Cart Integration" />
        <FoodImage
          uri={demoItem.imageUrl}
          aspectRatio={imageAspectRatios.foodCard}
          showBottomScrim
          accessibilityLabel={demoItem.name}
        >
          <View style={styles.scrimContent}>
            <AppText variant="title" color={colors.text.inverse}>
              {demoItem.name} (Demo)
            </AppText>
          </View>
        </FoodImage>

        <View style={styles.stepperRow}>
          <View style={styles.stepperMeta}>
            <AppText variant="subtitle">{demoItem.name}</AppText>
            <AppText variant="caption" color={colors.text.tertiary}>
              Total items in cart: {getTotalItems()}
            </AppText>
          </View>
          <QuantitySelector
            quantity={itemQty}
            onAdd={() => addItem(demoItem)}
            onIncrement={() => incrementItem(demoItem.id)}
            onDecrement={() => decrementItem(demoItem.id)}
          />
        </View>
      </View>

      <View style={styles.sectionCard}>
        <SectionHeader
          title="6. RestaurantCard"
          subtitle="Tap to test Restaurant Details transition"
        />
        <RestaurantCard
          restaurant={restaurants[0]}
          onPress={(r) => router.push(`/restaurant/${r.id}`)}
        />
      </View>

      <View style={styles.sectionCard}>
        <SectionHeader title="7. SkeletonLoader & BottomSheet" subtitle="Reanimated 60 FPS" />
        <View style={styles.skeletonGroup}>
          <SkeletonLoader height={120} borderRadius={radius.lg} />
          <SkeletonLoader width="70%" height={18} borderRadius={radius.xs} />
          <SkeletonLoader width="45%" height={14} borderRadius={radius.xs} />
        </View>
        <AppButton
          label="Open BottomSheet Demo"
          variant="secondary"
          fullWidth
          onPress={() => setSheetVisible(true)}
        />
      </View>

      <BottomSheet
        visible={sheetVisible}
        onClose={() => setSheetVisible(false)}
        title="Phase 1 BottomSheet"
      >
        <AppText variant="bodySmall" color={colors.text.secondary}>
          This BottomSheet uses Reanimated slide/fade transitions, safe-area bottom insets, and
          respects OS reduced-motion preferences.
        </AppText>
        <AppButton label="Close Sheet" fullWidth onPress={() => setSheetVisible(false)} />
      </BottomSheet>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  topTitleWrap: {
    flex: 1,
    gap: spacing.xxs,
  },
  sectionCard: {
    backgroundColor: colors.background.primary,
    borderRadius: radius.lg,
    padding: spacing.base,
    marginBottom: spacing.base,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  swatchGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  swatchItem: {
    width: '30%',
    minWidth: 90,
    gap: spacing.xxs,
  },
  swatchBox: {
    height: 36,
    borderRadius: radius.sm,
  },
  rowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
  scrimContent: {
    padding: spacing.md,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  stepperMeta: {
    flex: 1,
    gap: spacing.xxs,
  },
  skeletonGroup: {
    gap: spacing.xs,
  },
});
