import { Ionicons } from '@expo/vector-icons';
import { Redirect as ConnectedRedirect, router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';

import { AppButton, AppText, OrderHistoryCard } from '@/components';
import { WebShell, getOrderGridColumns, webLayout, webShadows } from '@/components/web';
import { useAppTheme } from '@/hooks';
import { Order, OrderStatus } from '@/models';
import { useConnectionStore, useOrderStore } from '@/stores';
import { colors, radius } from '@/theme';

type OrderFilter = 'all' | 'active' | 'scheduled' | 'delivered' | 'cancelled';

const ACTIVE_SET = new Set<OrderStatus>([
  'SCHEDULED_HOLD',
  'ORDER_PLACED',
  'ORDER_CONFIRMED',
  'PREPARING',
  'READY_FOR_PICKUP',
  'OUT_FOR_DELIVERY',
]);

export default function WebOrdersScreen() {
  const connected = useConnectionStore((s) => s.operatingMode === 'connected');
  if (connected) return <ConnectedRedirect href="/connected?screen=orders" />;
  return <WebOrdersContent />;
}

function WebOrdersContent() {
  const { width } = useWindowDimensions();
  const { palette } = useAppTheme();
  const orders = useOrderStore((s) => s.orders);

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<OrderFilter>('all');

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((order: Order) => {
      if (filter === 'active' && !ACTIVE_SET.has(order.status)) return false;
      if (filter === 'scheduled' && order.deliveryTiming !== 'SCHEDULED') return false;
      if (filter === 'delivered' && order.status !== 'DELIVERED') return false;
      if (filter === 'cancelled' && order.status !== 'CANCELLED') return false;
      if (!q) return true;
      const hay = `${order.restaurantName} ${order.id} ${order.items
        .map((i) => i.name)
        .join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [orders, filter, query]);

  const cols = getOrderGridColumns(width);
  const cardWidthPercent = cols === 2 ? '48.8%' : '100%';

  return (
    <WebShell maxWidth={webLayout.maxWidthStandard}>
      <View style={styles.headerRow}>
        <View>
          <AppText variant="h1" color={palette.text.primary} style={styles.title}>
            Your Orders
          </AppText>
          <AppText variant="bodySmall" color={palette.text.secondary}>
            Track active deliveries, review past meals, or reorder in one click
          </AppText>
        </View>
      </View>

      <View style={styles.controlsRow}>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: palette.surface.card, borderColor: palette.border.default },
          ]}
        >
          <Ionicons name="search" size={18} color={palette.text.tertiary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search by restaurant, dish, or order ID..."
            placeholderTextColor={palette.text.tertiary}
            style={[styles.searchInput, { color: palette.text.primary }]}
          />
        </View>

        <View style={styles.filterGroup}>
          {(
            [
              { key: 'all', label: 'All' },
              { key: 'active', label: 'Active' },
              { key: 'scheduled', label: 'Scheduled' },
              { key: 'delivered', label: 'Delivered' },
              { key: 'cancelled', label: 'Cancelled' },
            ] as { key: OrderFilter; label: string }[]
          ).map((tab) => {
            const active = filter === tab.key;
            return (
              <Pressable
                key={tab.key}
                accessibilityRole="button"
                onPress={() => setFilter(tab.key)}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: active ? colors.brand.secondary : palette.surface.card,
                    borderColor: active ? colors.brand.secondary : palette.border.default,
                  },
                ]}
              >
                <AppText
                  variant="captionBold"
                  color={active ? colors.text.inverse : palette.text.primary}
                >
                  {tab.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </View>

      {filteredOrders.length === 0 ? (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
            webShadows.card,
          ]}
        >
          <Ionicons name="receipt-outline" size={42} color={palette.text.tertiary} />
          <AppText variant="h3" color={palette.text.primary}>
            No orders found
          </AppText>
          <AppText variant="bodySmall" color={palette.text.secondary}>
            Place an order from campus restaurants to see live tracking and receipts here.
          </AppText>
          <AppButton label="Explore Restaurants" onPress={() => router.replace('/home')} />
        </View>
      ) : (
        <View style={styles.gridWrap}>
          {filteredOrders.map((order) => (
            <View key={order.id} style={{ width: cardWidthPercent }}>
              <OrderHistoryCard
                order={order}
                onViewOrder={(orderId) => router.push(`/orders/${orderId}`)}
                onTrackOrder={(orderId) => router.push(`/tracking/${orderId}`)}
              />
            </View>
          ))}
        </View>
      )}
    </WebShell>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    marginBottom: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  controlsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 14,
    marginBottom: 22,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 9,
    gap: 8,
    minWidth: 260,
    flex: 1,
    maxWidth: 420,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    // @ts-expect-error web outline
    outlineStyle: 'none',
  },
  filterGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 20,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: 56,
    paddingHorizontal: 24,
    borderRadius: radius.xl,
    borderWidth: 1,
    gap: 12,
  },
});
