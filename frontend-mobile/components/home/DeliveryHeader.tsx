import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText, IconButton } from '@/components/common';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useFavoritesStore, useLocationStore, useConnectionStore } from '@/stores';
import { customerOrders } from '@/services/repositories/customerOrders';
import { iconSizes, radius, spacing } from '@/theme';

export interface DeliveryHeaderProps {
  onLocationPress?: () => void;
  onProfilePress?: () => void;
  onFavoritesPress?: () => void;
  savingsBadgeLabel?: string;
}

export function DeliveryHeader({
  onLocationPress,
  onProfilePress,
  onFavoritesPress,
  savingsBadgeLabel,
}: DeliveryHeaderProps) {
  const { palette } = useAppTheme();
  const selectedLocation = useLocationStore((s) => s.selectedLocation);
  const favoriteCount = useFavoritesStore((s) => s.favoriteRestaurantIds.length);

  const connected = useConnectionStore(s => s.operatingMode === 'connected');
  const [connectedLocation, setConnectedLocation] = React.useState<string>();
  useFocusEffect(React.useCallback(() => {
    if (!connected) return;
    let active = true;
    void customerOrders.load().then(async saved => {
      const id = saved?.cart.location_id;
      const label = id ? (await customerOrders.locations()).find(location => location.location_id === id)?.name : undefined;
      if (active) setConnectedLocation(label);
    }).catch(() => { if (active) setConnectedLocation(undefined); });
    return () => { active = false; };
  }, [connected]));
  const primaryLabel = connected ? connectedLocation ?? 'Select campus delivery gate' : selectedLocation?.label ?? 'Select delivery location';
  const secondaryLabel = connected ? 'Connected campus delivery' : selectedLocation?.buildingOrGate ?? 'Campus delivery location';

  return (
    <View style={styles.container}>
      <AnimatedPressable
        onPress={onLocationPress ?? (() => router.push('/location'))}
        hapticFeedback
        accessibilityRole="button"
        accessibilityLabel={`Delivery location: ${primaryLabel}. Tap to change`}
        style={styles.locationPressable}
        testID="delivery-header-location"
      >
        <View style={styles.titleRow}>
          <Ionicons name="location" size={iconSizes.md} color={palette.brand.primary} />
          <AppText
            variant="title"
            color={palette.text.primary}
            numberOfLines={1}
            style={styles.primaryText}
          >
            {primaryLabel}
          </AppText>
          <Ionicons name="chevron-down" size={iconSizes.sm} color={palette.text.primary} />
        </View>
        <View style={styles.subRow}>
          <AppText variant="caption" color={palette.text.tertiary} numberOfLines={1} style={styles.secondaryText}>
            {secondaryLabel}
          </AppText>
          {savingsBadgeLabel && !connected ? (
            <View style={[styles.savingsChip, { backgroundColor: palette.surface.successTint }]}>
              <AppText variant="overline" color={palette.status.successDark}>
                {savingsBadgeLabel}
              </AppText>
            </View>
          ) : null}
        </View>
      </AnimatedPressable>

      <View style={styles.actionsRow}>
        <IconButton
          icon={
            <Ionicons
              name={favoriteCount > 0 ? 'heart' : 'heart-outline'}
              size={iconSizes.md}
              color={favoriteCount > 0 ? palette.status.error : palette.text.primary}
            />
          }
          accessibilityLabel="Saved Favourites"
          variant="ghost"
          size={40}
          onPress={onFavoritesPress ?? (() => router.push('/favourites'))}
        />
        <IconButton
          icon={<Ionicons name="person-circle-outline" size={iconSizes.xl} color={palette.text.primary} />}
          accessibilityLabel="Open Profile"
          variant="ghost"
          size={40}
          onPress={onProfilePress ?? (() => router.push('/(tabs)/profile'))}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  locationPressable: {
    flex: 1,
    gap: spacing.xxs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  primaryText: {
    flexShrink: 1,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  secondaryText: {
    flexShrink: 1,
  },
  savingsChip: {
    paddingHorizontal: spacing.xs,
    paddingVertical: 1,
    borderRadius: radius.xs,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
});
