import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import {
  AppButton,
  AppText,
  CampusPoolingMapCard,
  DeliveryCompletionCard,
  DeliveryHelpSheet,
  DeliveryUpdateBanner,
  GeographicTrackingMap,
  LiveETACard,
  TimelyOrderingMapBanner,
} from '@/components';
import { WebShell, webLayout, webShadows } from '@/components/web';
import { useAppTheme, useHaptics } from '@/hooks';
import { GeographicRouteGeometry, OrderStatus } from '@/models';
import { DeliveryTrackingMap } from '@/components/maps/DeliveryTrackingMap';
import { useOrderUpdates } from '@/components/orders/ConnectedUpdates';
import { coordinates } from '@/services/connectedStatus';
import { getFreeMapConfigStatus } from '@/services/geographicTrackingService';
import { customerOrders, type Receipt } from '@/services/repositories/customerOrders';
import {
  buildGeographicTrackingViewModel,
  createTrackingWebSocketClient,
  demoRepository,
  demoTrackingService,
  fetchOsrmRoadRoute,
} from '@/services';
import { useConnectionStore, useOrderStore } from '@/stores';
import { radius } from '@/theme';
import { formatISTTimeLabel, systemSchedulingClock } from '@/utils';

export default function WebOrderTrackingScreen() {
  const connected = useConnectionStore((s) => s.operatingMode === 'connected');
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  if (connected) return <ConnectedTracking key={orderId} orderId={orderId} />;
  return <WebTrackingContent />;
}

const connectedStatuses: Record<string, OrderStatus> = {
  SCHEDULED_HOLD: 'SCHEDULED_HOLD',
  ORDER_PLACED: 'ORDER_PLACED',
  KOT_FIRED_PREPARING: 'PREPARING',
  ORDER_CONFIRMED: 'ORDER_CONFIRMED',
  PREPARING: 'PREPARING',
  RIDER_WAITING_AT_RESTAURANT: 'READY_FOR_PICKUP',
  READY_FOR_PICKUP: 'READY_FOR_PICKUP',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
};

function ConnectedTracking({ orderId }: { orderId?: string }) {
  const [order, setOrder] = useState<Receipt>();
  const [error, setError] = useState(!orderId);
  const [attempt, retry] = useState(0);
  const [route, setRoute] = useState<GeographicRouteGeometry | null>(null);
  const stale = useOrderUpdates(order, true, setOrder);

  useEffect(() => {
    if (!orderId) return;
    let active = true;
    customerOrders.detail(orderId).then((receipt) => {
      if (active) setOrder(receipt);
    }).catch(() => {
      if (active) setError(true);
    });
    return () => { active = false; };
  }, [attempt, orderId]);

  const pickupLat = order?.pickup[0];
  const pickupLng = order?.pickup[1];
  const dropLat = order?.drop[0];
  const dropLng = order?.drop[1];
  const stops = useMemo(() => coordinates({
    pickup: [pickupLat ?? NaN, pickupLng ?? NaN],
    drop: [dropLat ?? NaN, dropLng ?? NaN],
  }), [dropLat, dropLng, pickupLat, pickupLng]);

  useEffect(() => {
    if (!stops) return;
    const [pickup, drop] = stops;
    const controller = new AbortController();
    fetchOsrmRoadRoute([
      { id: 'pickup', kind: 'restaurant_pickup', coordinate: pickup, label: 'Restaurant', sequenceOrder: 1, isCompleted: false },
      { id: 'drop', kind: 'customer_destination', coordinate: drop, label: 'Destination', sequenceOrder: 2, isCompleted: false },
    ], 0, controller.signal).then((result) => {
      if (!controller.signal.aborted) setRoute(result);
    }).catch(() => {
      if (!controller.signal.aborted) setRoute(null);
    });
    return () => controller.abort();
  }, [attempt, stops]);

  const status = order ? connectedStatuses[order.state] : undefined;
  const rider = status === 'OUT_FOR_DELIVERY' && order?.rider
    ? coordinates({ pickup: order.rider, drop: order.drop })?.[0] ?? null
    : null;
  const eta = order?.eta_mins;
  const refresh = () => {
    setError(false);
    retry((value) => value + 1);
  };

  return (
    <WebShell maxWidth={webLayout.maxWidthWide}>
      <View style={styles.connectedContent}>
        <AppText variant="h2">Live Delivery Tracking</AppText>
        {order && <AppText variant="caption">{order.restaurant} - {order.order_id} - Connected simulation</AppText>}
        {order && status && stops && (
          <DeliveryTrackingMap restaurantName={order.restaurant} destinationLabel={order.location}
            pickupCoordinate={stops[0]} dropoffCoordinate={stops[1]}
            routeProgress={0} isRiderActive={rider !== null} onRetryConnection={refresh}
            viewModel={{
              orderId: order.order_id, status, mapConfig: getFreeMapConfigStatus(), geoRoute: route,
              riderCoordinate: rider, riderHeadingDeg: 0, shouldShowRiderMovement: rider !== null,
              isScheduledPrePrep: status === 'SCHEDULED_HOLD', remainingDistanceMeters: 0,
              etaMinutes: eta ?? 0, arrivalWindowLabel: '',
              connectionState: stale ? 'reconnecting' : 'connected',
            }} />
        )}
        {order && status && (eta != null || status === 'DELIVERED' || status === 'CANCELLED') ? (
          <LiveETACard status={status} etaMinutes={eta == null ? 0 : Math.round(eta)}
            arrivalWindowLabel={eta == null ? (status === 'DELIVERED' ? 'Delivery complete' : 'Order cancelled')
              : formatISTTimeLabel(Date.now() + eta * 60_000)} />
        ) : (
          <AppText variant="body">{order ? order.state : error ? 'Could not load this order.' : 'Loading order…'}</AppText>
        )}
        {order && !stops && <AppText variant="body">Tracking coordinates are unavailable.</AppText>}
        {(error || stale) && <AppButton label="Retry tracking connection" onPress={refresh} />}
      </View>
    </WebShell>
  );
}

function WebTrackingContent() {
  const { width } = useWindowDimensions();
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const { success } = useHaptics();
  const { palette } = useAppTheme();
  const isDesktop = width >= 960;

  const order = useOrderStore((s) => (orderId ? s.getOrderById(orderId) : undefined));
  const markOrderDelivered = useOrderStore((s) => s.markOrderDelivered);

  const [tick, setTick] = useState(0);
  const [isFocused, setIsFocused] = useState(true);
  const [helpVisible, setHelpVisible] = useState(false);
  const [resolvedGeoRoute, setResolvedGeoRoute] = useState<GeographicRouteGeometry | null>(null);
  const wsClient = useMemo(() => createTrackingWebSocketClient(), []);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      setTick((t) => t + 1);
      if (orderId) wsClient.connect(orderId);
      return () => {
        setIsFocused(false);
        wsClient.disconnect();
      };
    }, [orderId, wsClient]),
  );

  const snapshot = useMemo(() => {
    if (!order) return null;
    void tick;
    return demoTrackingService.getTrackingSnapshot(order, systemSchedulingClock);
  }, [order, tick]);

  const restaurant = useMemo(
    () => (order ? demoRepository.getRestaurantById(order.restaurantId) : undefined),
    [order],
  );

  const baseGeoViewModel = useMemo(() => {
    if (!order || !snapshot) return null;
    return buildGeographicTrackingViewModel(order, snapshot, restaurant);
  }, [order, restaurant, snapshot]);

  useEffect(() => {
    if (!order || !snapshot) {
      return;
    }
    const restLat = restaurant?.branch.latitude ?? 12.9716;
    const restLng = restaurant?.branch.longitude ?? 77.5946;
    const destLat = order.deliveryLocation.latitude ?? 12.9762;
    const destLng = order.deliveryLocation.longitude ?? 77.6012;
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
        ? 1 -
          snapshot.routeProgress.remainingDistanceMeters /
            snapshot.routeProgress.totalDistanceMeters
        : 0;

    const controller = new AbortController();
    fetchOsrmRoadRoute(stops, progressRatio, controller.signal)
      .then((route) => {
        if (!controller.signal.aborted) setResolvedGeoRoute(route);
      })
      .catch(() => {
        if (!controller.signal.aborted) setResolvedGeoRoute(null);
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
    !snapshot || snapshot.status === 'DELIVERED' || snapshot.status === 'CANCELLED';

  useEffect(() => {
    if (!isFocused || isTerminal) return undefined;
    const timer = setInterval(() => setTick((t) => t + 1), 5000);
    return () => clearInterval(timer);
  }, [isFocused, isTerminal]);

  useEffect(() => {
    if (order && snapshot?.isCompleted && order.status !== 'DELIVERED') {
      markOrderDelivered(order.id, snapshot.deliveredAtIso);
      success();
    }
  }, [markOrderDelivered, order, snapshot?.deliveredAtIso, snapshot?.isCompleted, success]);

  if (!order || !snapshot) {
    return (
      <WebShell maxWidth={webLayout.maxWidthNarrow}>
        <View style={styles.notFoundBox} testID="tracking-order-not-found">
          <Ionicons name="navigate-outline" size={44} color={palette.text.tertiary} />
          <AppText variant="h2" color={palette.text.primary}>
            Order not found
          </AppText>
          <AppText variant="bodySmall" color={palette.text.secondary}>
            No local demo order found for &quot;{orderId ?? 'unknown'}&quot;.
          </AppText>
          <AppButton label="View Orders" onPress={() => router.replace('/orders')} />
        </View>
      </WebShell>
    );
  }

  return (
    <WebShell maxWidth={webLayout.maxWidthWide}>
      <View style={styles.topHeader}>
        <View>
          <AppText variant="h1" color={palette.text.primary} style={styles.title}>
            Live Delivery Tracking
          </AppText>
          <AppText variant="bodySmall" color={palette.text.secondary}>
            {order.restaurantName} • Order {order.id} • OpenStreetMap &amp; OSRM
          </AppText>
        </View>
        <View style={styles.topActions}>
          <AppButton
            label="Delivery Help"
            variant="secondary"
            onPress={() => setHelpVisible(true)}
          />
          <AppButton
            label="Order Details"
            variant="secondary"
            onPress={() => router.push(`/orders/${order.id}`)}
          />
        </View>
      </View>

      <View style={[styles.splitLayout, !isDesktop && styles.splitStacked]}>
        <View style={[styles.mapCard, { borderColor: palette.border.subtle }, webShadows.card]}>
          {geoViewModel ? (
            <GeographicTrackingMap
              viewModel={geoViewModel}
              snapshot={snapshot}
              restaurantName={order.restaurantName}
              destinationLabel={order.deliveryLocation.label}
              isRiderActive={isFocused && snapshot.status === 'OUT_FOR_DELIVERY'}
              onRetryConnection={() => {
                wsClient.retry(order.id);
                setTick((t) => t + 1);
              }}
            />
          ) : null}
        </View>

        <View style={styles.infoCol}>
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

          <TimelyOrderingMapBanner order={order} snapshot={snapshot} />
          <CampusPoolingMapCard order={order} snapshot={snapshot} />

          {snapshot.isCompleted ? (
            <DeliveryCompletionCard
              deliveredAtIso={snapshot.deliveredAtIso}
              destinationLabel={order.deliveryLocation.label}
              reviewEligible={snapshot.reviewEligible}
              onViewOrderDetails={() => router.push(`/order-confirmation/${order.id}`)}
              onRateOrder={() => router.push(`/review/${order.id}`)}
            />
          ) : null}

          <View
            style={[
              styles.summaryCard,
              { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
              webShadows.card,
            ]}
          >
            <AppText variant="captionBold" color={palette.text.primary} style={styles.bold}>
              Delivering to {order.deliveryLocation.label}
            </AppText>
            <AppText variant="caption" color={palette.text.secondary}>
              {order.items.length} {order.items.length === 1 ? 'item' : 'items'} • Total ₹
              {order.bill.totalPayable}
            </AppText>
            {order.status !== 'DELIVERED' && order.status !== 'CANCELLED' ? (
              <AppButton
                label="Mark Delivered (Demo)"
                variant="secondary"
                onPress={() => markOrderDelivered(order.id, new Date().toISOString())}
              />
            ) : null}
          </View>
        </View>
      </View>

      <DeliveryHelpSheet
        visible={helpVisible}
        order={order}
        snapshot={snapshot}
        onClose={() => setHelpVisible(false)}
      />
    </WebShell>
  );
}

const styles = StyleSheet.create({
  connectedContent: { gap: 16, paddingVertical: 24 },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  topActions: {
    flexDirection: 'row',
    gap: 10,
  },
  notFoundBox: {
    alignItems: 'center',
    paddingVertical: 64,
    gap: 12,
  },
  splitLayout: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 24,
  },
  splitStacked: {
    flexDirection: 'column',
  },
  mapCard: {
    flex: 1.4,
    width: '100%',
    borderRadius: radius.xxl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  infoCol: {
    flex: 1,
    width: '100%',
    gap: 14,
  },
  summaryCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  bold: {
    fontWeight: '700',
  },
});
