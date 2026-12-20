import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { ComponentRef, useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, TextInput, View } from 'react-native';

import {
  AnimatedPressable,
  AnimatedSegmentedControl,
  AppButton,
  AppText,
  OrderHistoryCard,
  OriginAwareMenu,
  ScreenContainer,
} from '@/components';
import { useAppTheme } from '@/hooks';
import { Order, OrderStatus } from '@/models';
import { formatConnectedError, mapReceiptToOrder } from '@/services';
import { customerOrders } from '@/services/repositories/customerOrders';
import { useConnectionStore, useOrderStore } from '@/stores';
import { colors, radius, spacing, typographyVariants } from '@/theme';

type OrderFilter = 'all' | 'active' | 'scheduled' | 'delivered' | 'cancelled';
type OrderSort = 'recent' | 'oldest' | 'active_first';

const ACTIVE_SET = new Set<OrderStatus>([
  'SCHEDULED_HOLD',
  'ORDER_PLACED',
  'ORDER_CONFIRMED',
  'PREPARING',
  'READY_FOR_PICKUP',
  'OUT_FOR_DELIVERY',
]);

export default function OrdersTabScreen() {
  const { palette } = useAppTheme();
  const operatingMode = useConnectionStore((s) => s.operatingMode);
  const demoOrders = useOrderStore((s) => s.orders);

  const [connectedOrders, setConnectedOrders] = useState<Order[]>([]);
  const [connectedLoading, setConnectedLoading] = useState(operatingMode === 'connected');
  const [connectedError, setConnectedError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (operatingMode !== 'connected') {
        setConnectedLoading(false);
        setConnectedError(null);
        return;
      }
      let active = true;
      setConnectedLoading(true);
      setConnectedError(null);
      customerOrders
        .history()
        .then((receipts) => {
          if (active) {
            setConnectedOrders(receipts.map(mapReceiptToOrder));
            setConnectedLoading(false);
          }
        })
        .catch((err) => {
          if (active) {
            setConnectedError(formatConnectedError(err, 'Unable to load your orders from the server.'));
            setConnectedLoading(false);
          }
        });
      return () => {
        active = false;
      };
    }, [operatingMode, retryTick]),
  );

  const orders = operatingMode === 'connected' ? connectedOrders : demoOrders;
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<OrderFilter>('all');
  const [sortBy, setSortBy] = useState<OrderSort>('recent');
  const [sortMenuVisible, setSortMenuVisible] = useState(false);
  const [sortAnchor, setSortAnchor] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const sortTriggerRef = useRef<ComponentRef<typeof View>>(null);

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = orders.filter((order: Order) => {
      if (filter === 'active' && !ACTIVE_SET.has(order.status)) return false;
      if (filter === 'scheduled' && order.deliveryTiming !== 'SCHEDULED') return false;
      if (filter === 'delivered' && order.status !== 'DELIVERED') return false;
      if (filter === 'cancelled' && order.status !== 'CANCELLED') return false;

      if (!q) return true;
      const matchesRest = order.restaurantName.toLowerCase().includes(q);
      const matchesId = order.id.toLowerCase().includes(q);
      const matchesItem = order.items.some((i) => i.name.toLowerCase().includes(q));
      return matchesRest || matchesId || matchesItem;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'active_first') {
        const aAct = ACTIVE_SET.has(a.status) ? 0 : 1;
        const bAct = ACTIVE_SET.has(b.status) ? 0 : 1;
        if (aAct !== bAct) return aAct - bAct;
      }
      const aTime = Date.parse(a.placedAtIso) || 0;
      const bTime = Date.parse(b.placedAtIso) || 0;
      return sortBy === 'oldest' ? aTime - bTime : bTime - aTime;
    });
  }, [filter, orders, query, sortBy]);

  return (
    <ScreenContainer
      edges={['top']}
      horizontalPadding={false}
      backgroundColor={palette.background.canvas}
      style={styles.root}
    >
      <View
        style={[
          styles.header,
          {
            backgroundColor: palette.surface.card,
            borderBottomColor: palette.border.subtle,
          },
        ]}
      >
        <AppText variant="h2" color={palette.text.primary}>
          Orders
        </AppText>
        <AppText variant="caption" color={palette.text.secondary}>
          {operatingMode === 'connected'
            ? 'Live campus orders synced with ZestFlow backend'
            : 'Local demonstration orders stored on this device'}
        </AppText>

        <View
          style={[
            styles.searchBox,
            {
              backgroundColor: palette.surface.interactive,
              borderColor: palette.border.subtle,
            },
          ]}
        >
          <Ionicons name="search" size={18} color={colors.text.tertiary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search by restaurant, dish, or order ID"
            placeholderTextColor={colors.text.muted}
            style={styles.searchInput}
            testID="orders-search-input"
          />
          {query.length > 0 ? (
            <AnimatedPressable onPress={() => setQuery('')}>
              <Ionicons name="close-circle" size={18} color={colors.text.tertiary} />
            </AnimatedPressable>
          ) : null}
        </View>

        <View style={styles.filterBarRow}>
          <View style={styles.flex}>
            <AnimatedSegmentedControl
              options={[
                { key: 'all', label: 'All' },
                { key: 'active', label: 'Active' },
                { key: 'scheduled', label: 'Scheduled' },
                { key: 'delivered', label: 'Delivered' },
                { key: 'cancelled', label: 'Cancelled' },
              ]}
              selectedKey={filter}
              onSelect={(key) => setFilter(key as OrderFilter)}
              scrollable
              testIDPrefix="orders-filter"
            />
          </View>

          <View ref={sortTriggerRef} collapsable={false}>
            <AnimatedPressable
              onPress={() => {
                if (sortTriggerRef.current?.measureInWindow) {
                  sortTriggerRef.current.measureInWindow((x, y, width, height) => {
                    setSortAnchor({ x, y, width, height });
                    setSortMenuVisible(true);
                  });
                }
                setSortMenuVisible(true);
              }}
              style={styles.sortChip}
              testID="orders-sort-toggle"
            >
              <Ionicons name="swap-vertical" size={14} color={colors.brand.primaryDark} />
              <AppText variant="captionBold" color={colors.brand.primaryDark}>
                {sortBy === 'recent'
                  ? 'Newest'
                  : sortBy === 'active_first'
                    ? 'Active First'
                    : 'Oldest'}
              </AppText>
            </AnimatedPressable>
          </View>
        </View>
      </View>

      <OriginAwareMenu
        visible={sortMenuVisible}
        anchor={sortAnchor}
        options={[
          { id: 'recent', label: 'Newest First' },
          { id: 'active_first', label: 'Active First' },
          { id: 'oldest', label: 'Oldest First' },
        ]}
        onSelect={(id) => setSortBy(id as OrderSort)}
        onClose={() => setSortMenuVisible(false)}
      />

      {operatingMode === 'connected' && connectedLoading && orders.length === 0 ? (
        <View style={styles.emptyState}>
          <ActivityIndicator size="large" color={colors.brand.primary} />
          <AppText variant="bodySmall" color={colors.text.secondary} align="center">
            Loading your orders from ZestFlow server…
          </AppText>
        </View>
      ) : operatingMode === 'connected' && connectedError && orders.length === 0 ? (
        <View style={styles.emptyState} testID="orders-connected-error">
          <Ionicons name="cloud-offline-outline" size={48} color={colors.status.error} />
          <AppText variant="h3" align="center">
            Could not load orders
          </AppText>
          <AppText variant="bodySmall" color={colors.status.error} align="center">
            {connectedError}
          </AppText>
          <AppButton label="Retry" onPress={() => setRetryTick((n) => n + 1)} />
        </View>
      ) : filteredOrders.length === 0 ? (
        <View style={styles.emptyState} testID="orders-empty-state">
          <Ionicons name="receipt-outline" size={52} color={colors.text.tertiary} />
          <AppText variant="h3" align="center">
            {orders.length === 0
              ? operatingMode === 'connected'
                ? 'No orders yet'
                : 'No demo orders yet'
              : 'No matching orders'}
          </AppText>
          <AppText variant="bodySmall" color={colors.text.secondary} align="center">
            {orders.length === 0
              ? operatingMode === 'connected'
                ? 'Place an order from any campus restaurant to track it here.'
                : 'Place a simulated order from any restaurant menu to see it here.'
              : 'Try clearing your search or switching order filters.'}
          </AppText>
          <AppButton
            label={orders.length === 0 ? 'Explore Restaurants' : 'Reset Filters'}
            onPress={() => {
              if (orders.length === 0) {
                router.replace('/(tabs)/food');
              } else {
                setQuery('');
                setFilter('all');
              }
            }}
          />
        </View>
      ) : (
        <FlatList
          data={filteredOrders}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <OrderHistoryCard
              order={item}
              onViewOrder={(orderId) => router.push(`/orders/${orderId}`)}
              onTrackOrder={(orderId) => router.push(`/tracking/${orderId}`)}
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
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    backgroundColor: colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
    gap: spacing.sm,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.surface.muted,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  searchInput: {
    ...typographyVariants.bodySmall,
    flex: 1,
    minHeight: 36,
    color: colors.text.primary,
  },
  filterBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  flex: {
    flex: 1,
  },
  sortChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.md,
    backgroundColor: colors.brand.primaryTint,
  },
  listContent: {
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
