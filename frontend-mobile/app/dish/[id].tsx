import { useConnectionStore } from '@/stores/useConnectionStore';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import {
  AppButton,
  AppText,
  BottomSheet,
  DishDetails,
  FoodCustomizationSheet,
  IconButton,
  ScreenContainer,
  StickyCartPreview,
} from '@/components';
import { CustomizationSelection, FoodItem, Restaurant } from '@/models';
import {
  connectedCatalogueRepository,
  demoRepository,
  formatConnectedError,
} from '@/services';
import { useCartStore } from '@/stores';
import { colors, iconSizes, spacing } from '@/theme';

export default function DishDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const operatingMode = useConnectionStore((s) => s.operatingMode);
  const localItem = operatingMode === 'demo' ? demoRepository.getFoodItemById(id ?? '') : undefined;
  const localRestaurant = localItem ? demoRepository.getRestaurantById(localItem.restaurantId) : undefined;

  const [connectedData, setConnectedData] = useState<{
    item?: FoodItem;
    restaurant?: Restaurant;
  } | null>(null);
  const [loading, setLoading] = useState(operatingMode === 'connected');
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    if (operatingMode !== 'connected' || !id) {
      setConnectedData(null);
      setLoading(false);
      setError(null);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    connectedCatalogueRepository
      .search('', undefined, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        const found = result.items.find((x) => x.id === id);
        const rest = found ? result.restaurants.find((r) => r.id === found.restaurantId) : undefined;
        setConnectedData({ item: found, restaurant: rest });
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(formatConnectedError(err, 'Could not load dish from the connected server.'));
        setLoading(false);
      });
    return () => controller.abort();
  }, [id, operatingMode, retryTick]);

  const item = operatingMode === 'connected' ? connectedData?.item : localItem;
  const restaurant = operatingMode === 'connected' ? connectedData?.restaurant : localRestaurant;
  const tryAddItem = useCartStore((s) => s.tryAddItem);
  const replaceCartWithItem = useCartStore((s) => s.replaceCartWithItem);

  const [customizing, setCustomizing] = useState(false);
  const [conflictItem, setConflictItem] = useState<{
    item: FoodItem;
    selections?: CustomizationSelection[];
    quantity?: number;
    existingRestaurantName: string;
  } | null>(null);

  if (operatingMode === 'connected' && loading) {
    return (
      <ScreenContainer contentContainerStyle={styles.notFound}>
        <ActivityIndicator size="large" color={colors.brand.primary} />
        <AppText variant="bodySmall" color={colors.text.secondary} align="center">
          Loading dish from ZestFlow server…
        </AppText>
      </ScreenContainer>
    );
  }

  if (operatingMode === 'connected' && error) {
    return (
      <ScreenContainer contentContainerStyle={styles.notFound}>
        <AppText variant="h3" align="center">
          Could not load dish
        </AppText>
        <AppText variant="bodySmall" color={colors.status.error} align="center">
          {error}
        </AppText>
        <AppButton label="Retry" onPress={() => setRetryTick((n) => n + 1)} />
        <AppButton label="Back to Home" variant="outline" onPress={() => router.replace('/(tabs)/home')} />
      </ScreenContainer>
    );
  }

  if (!item) {
    return (
      <ScreenContainer contentContainerStyle={styles.notFound}>
        <AppText variant="h2" align="center">
          Dish not found
        </AppText>
        <AppText variant="bodySmall" color={colors.text.secondary} align="center">
          {operatingMode === 'connected'
            ? 'This dish ID is not available in the connected campus catalogue.'
            : 'This dish ID is not available in the demonstration catalogue.'}
        </AppText>
        <AppButton label="Back to Home" onPress={() => router.replace('/(tabs)/home')} />
      </ScreenContainer>
    );
  }

  return (
    <View style={styles.root}>
      <ScreenContainer scrollable contentContainerStyle={styles.scrollPad}>
        <View style={styles.topBar}>
          <IconButton
            icon={<Ionicons name="arrow-back" size={iconSizes.md} color={colors.text.primary} />}
            accessibilityLabel="Go back"
            onPress={() => router.back()}
          />
          <AppText variant="title" numberOfLines={1} style={styles.headerTitle}>
            {item.name}
          </AppText>
        </View>

        <DishDetails
          item={item}
          restaurant={restaurant}
          onVisitRestaurant={(restId) => router.push(`/restaurant/${restId}`)}
          onCustomizePress={() => setCustomizing(true)}
          onRestaurantConflict={(dish, existingRestaurantId) => {
            const existing = demoRepository.getRestaurantById(existingRestaurantId);
            setConflictItem({
              item: dish,
              existingRestaurantName: existing?.name ?? 'another restaurant',
            });
          }}
        />
      </ScreenContainer>

      <StickyCartPreview />

      <FoodCustomizationSheet
        visible={customizing}
        item={item}
        onClose={() => setCustomizing(false)}
        onConfirmAdd={(dish, selections, qty) => {
          const res = tryAddItem(dish, selections, qty);
          setCustomizing(false);
          if (!res.added && res.reason === 'different_restaurant' && res.conflictRestaurantId) {
            const existing = demoRepository.getRestaurantById(res.conflictRestaurantId);
            setConflictItem({
              item: dish,
              selections,
              quantity: qty,
              existingRestaurantName: existing?.name ?? 'another restaurant',
            });
          }
        }}
      />

      <BottomSheet
        visible={conflictItem !== null}
        onClose={() => setConflictItem(null)}
        title="Replace cart items?"
      >
        {conflictItem ? (
          <View style={styles.conflictBody}>
            <AppText variant="bodySmall" color={colors.text.secondary}>
              Your cart contains items from {conflictItem.existingRestaurantName}. Would you
              like to clear your existing cart and add {conflictItem.item.name} instead?
            </AppText>
            <View style={styles.conflictActions}>
              <AppButton
                label="Keep existing cart"
                variant="outline"
                onPress={() => setConflictItem(null)}
                style={styles.conflictBtn}
              />
              <AppButton
                label="Replace cart"
                onPress={() => {
                  replaceCartWithItem(
                    conflictItem.item,
                    conflictItem.selections,
                    conflictItem.quantity,
                  );
                  setConflictItem(null);
                }}
                style={styles.conflictBtn}
              />
            </View>
          </View>
        ) : null}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  scrollPad: {
    paddingBottom: 110,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  headerTitle: {
    flex: 1,
  },
  notFound: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  conflictBody: {
    gap: spacing.md,
  },
  conflictActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  conflictBtn: {
    flex: 1,
  },
});
