import { useConnectionStore } from '@/stores/useConnectionStore';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import {
  AppButton,
  AppText,
  CampusPoolingMapCard,
  DeliveryCompletionCard,
  DeliveryHelpSheet,
  DeliveryUpdateBanner,
  GeographicTrackingMap,
  IconButton,
  LiveETACard,
  ScreenContainer,
  TimelyOrderingMapBanner,
  TrackingBottomSheet,
} from '@/components';
import { useAppTheme, useHaptics } from '@/hooks';
import {
  buildConnectedTrackingSnapshot,
  buildGeographicTrackingViewModel,
  createTrackingWebSocketClient,
  demoRepository,
  demoTrackingService,
  fetchOsrmRoadRoute,
  formatConnectedError,
  mapReceiptToOrder,
} from '@/services';
import { customerOrders, Receipt } from '@/services/repositories/customerOrders';
import { GeographicRouteGeometry, Order } from '@/models';
import { useOrderStore } from '@/stores';
import { colors, iconSizes, radius, spacing } from '@/theme';
import { formatISTTimeLabel, systemSchedulingClock } from '@/utils';

export default function OrderTrackingScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const operatingMode = useConnectionStore((s) => s.operatingMode);
  const { success } = useHaptics();
  const { palette } = useAppTheme();
  const localOrder = useOrderStore((s) => (orderId ? s.getOrderById(orderId) : undefined));
  const markOrderDelivered = useOrderStore((s) => s.markOrderDelivered);

  const [connectedReceipt, setConnectedReceipt] = useState<Receipt | null>(null);
  const [connectedLoading, setConnectedLoading] = useState(operatingMode === 'connected');
  const [connectedError, setConnectedError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  const [tick, setTick] = useState(0);
  const [isScreenFocused, setIsScreenFocused] = useState(true);
  const [helpVisible, setHelpVisible] = useState(false);
  const wsClient = useMemo(() => createTrackingWebSocketClient(), []);

  useFocusEffect(
    useCallback(() => {
      setIsScreenFocused(true);
      setTick((t) => t + 1);
      if (operatingMode !== 'connected' && orderId) {
        wsClient.connect(orderId);
      }
      return () => {
        setIsScreenFocused(false);
        wsClient.disconnect();
      };
    }, [operatingMode, orderId, wsClient]),
  );

  useEffect(() => {
    if (operatingMode !== 'connected' || !orderId) {
      setConnectedReceipt(null);
      setConnectedLoading(false);
      setConnectedError(null);
      return;
    }
    let active = true;
    let socket: WebSocket | undefined;
    setConnectedLoading(true);
    setConnectedError(null);
    customerOrders
      .detail(orderId)
      .then((r) => {
        if (!active) return;
        setConnectedReceipt(r);
        setConnectedLoading(false);
        if (r.live) {
          customerOrders
            .watch(orderId, (next) => {
              if (active) setConnectedReceipt(next);
            })
            .then((ws) => {
              if (active) socket = ws;
              else ws.close();
            })
            .catch(() => {});
        }
      })
      .catch((err) => {
        if (!active) return;
        setConnectedReceipt(null);
        setConnectedError(formatConnectedError(err, 'Could not load live tracking for this order.'));
        setConnectedLoading(false);
      });

    return () => {
      active = false;
      socket?.close();
    };
  }, [operatingMode, orderId, retryTick]);

  const order: Order | undefined = useMemo(() => {
    if (operatingMode === 'connected') {
      return connectedReceipt ? mapReceiptToOrder(connectedReceipt) : undefined;
    }
    return localOrder;
  }, [connectedReceipt, localOrder, operatingMode]);

  const snapshot = useMemo(() => {
    if (!order) return null;
    if (operatingMode === 'connected' && connectedReceipt) {
      return buildConnectedTrackingSnapshot(connectedReceipt, order);
    }
    void tick;
    return demoTrackingService.getTrackingSnapshot(order, systemSchedulingClock);
  }, [connectedReceipt, operatingMode, order, tick]);

  const restaurant = useMemo(
    () =>
      operatingMode === 'demo' && order
        ? demoRepository.getRestaurantById(order.restaurantId)
        : undefined,
    [operatingMode, order],
  );

  const [resolvedGeoRoute, setResolvedGeoRoute] = useState<GeographicRouteGeometry | null>(null);

  const baseGeoViewModel = useMemo(() => {
    if (!order || !snapshot) return null;
    return buildGeographicTrackingViewModel(order, snapshot, restaurant);
  }, [order, restaurant, snapshot]);

  useEffect(() => {
    if (!order || !snapshot) {
      setResolvedGeoRoute(null);
      return;
    }
    const restLat = connectedReceipt?.pickup?.[0] ?? restaurant?.branch.latitude ?? 17.5165;
    const restLng = connectedReceipt?.pickup?.[1] ?? restaurant?.branch.longitude ?? 78.6272;
    const destLat = connectedReceipt?.drop?.[0] ?? order.deliveryLocation.latitude ?? 17.5205;
    const destLng = connectedReceipt?.drop?.[1] ?? order.deliveryLocation.longitude ?? 78.6312;
    const stops = [
      {
        id: `stop-rest-${order.restaurantId}`,
        kind: 'restaurant_pickup' as const,
        coordinate: { latitude: restLat, longitude: restLng },
        label: order.restaurantName,
        sequenceOrder: 1,
        isCompleted: snapshot.status === 'OUT_FOR_DELIVERY' || snapshot.status === 'DELIVERED',
      },
      ...(order.deliveryMode === 'CAMPUS_POOL'
        ? [
            {
              id: `stop-pool-1-${order.id}`,
              kind: 'pooled_drop' as const,
              coordinate: {
                latitude: (restLat + destLat) / 2,
                longitude: (restLng + destLng) / 2,
              },
              label: 'Pooled Campus Stop (Identity Protected)',
              sequenceOrder: 2,
              isCompleted: snapshot.status === 'DELIVERED',
              isAnonymized: true,
            },
          ]
        : []),
      {
        id: `stop-dest-${order.deliveryLocation.id}`,
        kind: 'customer_destination' as const,
        coordinate: { latitude: destLat, longitude: destLng },
        label: order.deliveryLocation.label,
        sequenceOrder: order.deliveryMode === 'CAMPUS_POOL' ? 3 : 2,
        isCompleted: snapshot.status === 'DELIVERED',
      },
    ];
    const progressRatio =
      snapshot.routeProgress.totalDistanceMeters > 0
        ? 1 - snapshot.routeProgress.remainingDistanceMeters / snapshot.routeProgress.totalDistanceMeters
        : 0;

    const controller = new AbortController();
    fetchOsrmRoadRoute(stops, progressRatio, controller.signal)
      .then((route) => {
        if (!controller.signal.aborted) {
          setResolvedGeoRoute(route);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setResolvedGeoRoute(null);
        }
      });

    return () => controller.abort();
  }, [order, restaurant?.branch.latitude, restaurant?.branch.longitude, snapshot]);

  const geoViewModel = useMemo(() => {
    if (!order || !snapshot || !baseGeoViewModel) return null;
    return buildGeographicTrackingViewModel(
      order,
      snapshot,
      restaurant,
      false,
      resolvedGeoRoute,
    );
  }, [baseGeoViewModel, order, resolvedGeoRoute, restaurant, snapshot]);

  const isTerminal =
    !snapshot ||
    snapshot.status === 'DELIVERED' ||
    snapshot.status === 'CANCELLED';

  useEffect(() => {
    if (!isScreenFocused || isTerminal || operatingMode === 'connected') return undefined;
    const timer = setInterval(() => {
      setTick((t) => t + 1);
    }, 5000);
    return () => clearInterval(timer);
  }, [isScreenFocused, isTerminal, operatingMode]);

  useEffect(() => {
    if (
      operatingMode === 'demo' &&
      order &&
      snapshot?.isCompleted &&
      order.status !== 'DELIVERED'
    ) {
      markOrderDelivered(order.id, snapshot.deliveredAtIso);
      success();
    }
  }, [markOrderDelivered, operatingMode, order, snapshot?.deliveredAtIso, snapshot?.isCompleted, success]);

  return (
    <ScreenContainer
      edges={['top', 'bottom']}
      horizontalPadding={false}
      backgroundColor={palette.background.canvas}
      style={styles.root}
    >
      <View
        style={[
          styles.topBar,
          {
            backgroundColor: palette.surface.card,
            borderBottomColor: palette.border.subtle,
          },
        ]}
      >
        <IconButton
          icon={<Ionicons name="arrow-back" size={iconSizes.md} color={palette.text.primary} />}
          accessibilityLabel="Go back"
          style={{ backgroundColor: palette.surface.interactive }}
          onPress={() => router.back()}
        />
        <View style={styles.headerTitle}>
          <AppText variant="title" color={palette.text.primary} numberOfLines={1}>
            {order ? order.restaurantName : 'Order Tracking'}
          </AppText>
          {order ? (
            <AppText variant="caption" color={palette.text.secondary} numberOfLines={1}>
              {order.id} • {operatingMode === 'connected' ? 'Live Tracking' : 'Simulated Tracking'}
            </AppText>
          ) : null}
        </View>
        {order ? (
          <IconButton
            icon={<Ionicons name="help-circle-outline" size={iconSizes.md} color={palette.text.primary} />}
            accessibilityLabel="Open delivery help"
            style={{ backgroundColor: palette.surface.interactive }}
            onPress={() => setHelpVisible(true)}
          />
        ) : null}
      </View>

      {operatingMode === 'connected' && connectedLoading ? (
        <View style={[styles.missingCard, { backgroundColor: palette.surface.card }]}>
          <ActivityIndicator size="large" color={colors.brand.primary} />
          <AppText variant="bodySmall" color={palette.text.secondary} align="center">
            Connecting to live order tracking…
          </AppText>
        </View>
      ) : operatingMode === 'connected' && connectedError ? (
        <View style={[styles.missingCard, { backgroundColor: palette.surface.card }]}>
          <AppText variant="h3" color={palette.text.primary}>Could not load tracking</AppText>
          <AppText variant="bodySmall" color={colors.status.error}>
            {connectedError}
          </AppText>
          <AppButton label="Retry" fullWidth onPress={() => setRetryTick((n) => n + 1)} />
        </View>
      ) : !order || !snapshot ? (
        <View
          style={[styles.missingCard, { backgroundColor: palette.surface.card }]}
          testID="tracking-order-not-found"
        >
          <AppText variant="h3" color={palette.text.primary}>Order not found</AppText>
          <AppText variant="bodySmall" color={palette.text.secondary}>
            {operatingMode === 'connected'
              ? `No connected order found for "${orderId ?? 'unknown'}".`
              : `No local demo order found for "${orderId ?? 'unknown'}".`}
          </AppText>
          <AppButton
            label="View All Orders"
            fullWidth
            onPress={() => router.replace('/(tabs)/orders')}
          />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {geoViewModel ? (
            <GeographicTrackingMap
              viewModel={geoViewModel}
              snapshot={snapshot}
              restaurantName={order.restaurantName}
              destinationLabel={order.deliveryLocation.label}
              isRiderActive={isScreenFocused && snapshot.status === 'OUT_FOR_DELIVERY'}
              onRetryConnection={() => {
                if (operatingMode === 'connected') {
                  setRetryTick((n) => n + 1);
                } else {
                  wsClient.retry(order.id);
                  setTick((t) => t + 1);
                }
              }}
            />
          ) : null}

          <TimelyOrderingMapBanner order={order} snapshot={snapshot} />
          <CampusPoolingMapCard order={order} snapshot={snapshot} />

          <LiveETACard
            status={snapshot.status}
            etaMinutes={snapshot.etaMinutes}
            arrivalWindowLabel={snapshot.arrivalWindowLabel}
            requestedTimeLabel={
              order.requestedDeliveryIso
                ? formatISTTimeLabel(Date.parse(order.requestedDeliveryIso))
                : undefined
            }
            scheduledRisk={snapshot.scheduledRisk}
          />

          <DeliveryUpdateBanner
            message={snapshot.bannerMessage}
            freshnessAtRisk={snapshot.freshnessAtRisk}
            freshnessExposureMinutes={snapshot.freshnessExposureMinutes}
            freshnessLimitMinutes={snapshot.freshnessLimitMinutes}
          />

          {snapshot.isCompleted ? (
            <DeliveryCompletionCard
              deliveredAtIso={snapshot.deliveredAtIso}
              destinationLabel={order.deliveryLocation.label}
              reviewEligible={snapshot.reviewEligible}
              onViewOrderDetails={() =>
                router.push(`/order-confirmation/${order.id}`)
              }
              onRateOrder={() =>
                router.push(`/review/${order.id}`)
              }
            />
          ) : null}

          <TrackingBottomSheet
            order={order}
            snapshot={snapshot}
            onOpenHelp={() => setHelpVisible(true)}
          />

          <AppButton
            label="Return Home"
            variant="secondary"
            fullWidth
            onPress={() => router.replace('/(tabs)/home')}
          />
        </ScrollView>
      )}

      {order && snapshot ? (
        <DeliveryHelpSheet
          visible={helpVisible}
          order={order}
          snapshot={snapshot}
          onClose={() => setHelpVisible(false)}
        />
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background.secondary,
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
  headerTitle: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  missingCard: {
    margin: spacing.lg,
    padding: spacing.xl,
    borderRadius: radius.lg,
    backgroundColor: colors.surface.card,
    gap: spacing.md,
  },
});
