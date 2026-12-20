import { useConnectionStore } from '@/stores/useConnectionStore';
import { ConnectedDiscovery } from '@/components/connected/ConnectedDiscovery';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import {
  AppButton,
  AppText,
  IconButton,
  RestaurantCard,
  ScreenContainer,
  SquashToggle,
} from '@/components';
import { Restaurant } from '@/models';
import { demoRepository } from '@/services';
import { useFavoritesStore } from '@/stores';
import { colors, iconSizes, spacing } from '@/theme';

export default function FavouritesScreen() {
  const connected = useConnectionStore(s => s.operatingMode === 'connected');
  const ids = useFavoritesStore(s => s.favoriteRestaurantIds);
  if (connected) return <ConnectedDiscovery discovery restaurantIds={ids} />;
  return <DemoScreen />;
}

function DemoScreen() {
  const favoriteIds = useFavoritesStore((s) => s.favoriteRestaurantIds);
  const [availableOnly, setAvailableOnly] = useState(false);

  const restaurants = useMemo(() => {
    const list: Restaurant[] = [];
    for (const id of favoriteIds) {
      const r = demoRepository.getRestaurantById(id);
      if (!r) continue;
      if (availableOnly && (r.isAvailable === false || !r.branch.isOpen)) continue;
      list.push(r);
    }
    return list;
  }, [availableOnly, favoriteIds]);

  return (
    <ScreenContainer edges={['top', 'bottom']} style={styles.root}>
      <View style={styles.topBar}>
        <IconButton
          icon={<Ionicons name="arrow-back" size={iconSizes.md} color={colors.text.primary} />}
          accessibilityLabel="Go back"
          onPress={() => router.back()}
        />
        <AppText variant="title" style={styles.flex}>
          Favourite Restaurants ({favoriteIds.length})
        </AppText>
        <View style={styles.openToggleRow}>
          <AppText variant="captionBold" color={colors.text.secondary}>
            Open
          </AppText>
          <SquashToggle
            value={availableOnly}
            onValueChange={setAvailableOnly}
            accessibilityLabel="Filter open favourite restaurants only"
            testID="favourites-open-only-toggle"
          />
        </View>
      </View>

      {restaurants.length === 0 ? (
        <View style={styles.emptyState} testID="favourites-empty-state">
          <Ionicons name="heart-outline" size={50} color={colors.text.tertiary} />
          <AppText variant="h3" align="center">
            No favourite restaurants
          </AppText>
          <AppText variant="bodySmall" color={colors.text.secondary} align="center">
            Tap the heart icon on any restaurant card to save it here.
          </AppText>
          <AppButton
            label="Explore Restaurants"
            onPress={() => router.replace('/(tabs)/food')}
          />
        </View>
      ) : (
        <FlatList
          data={restaurants}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <RestaurantCard
              restaurant={item}
              onPress={(r) => router.push(`/restaurant/${r.id}`)}
            />
          )}
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background.secondary,
  },
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  },
  openToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  list: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    gap: spacing.md,
  },
});
