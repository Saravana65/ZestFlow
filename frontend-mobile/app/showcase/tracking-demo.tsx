import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  AnimatedPressable,
  AppButton,
  AppText,
  CampusPoolingMapCard,
  DeliveryUpdateBanner,
  GeographicTrackingMap,
  LiveETACard,
  ScreenContainer,
  TimelyOrderingMapBanner,
  TrackingBottomSheet,
} from '@/components';
import { TRACKING_SCENARIO_LIST } from '@/data/trackingScenarios';
import { useAppTheme } from '@/hooks';
import { Order, TrackingScenarioId } from '@/models';
import {
  buildGeographicTrackingViewModel,
  calculateCartBill,
  demoRepository,
  demoTrackingService,
} from '@/services';
import { useOrderStore } from '@/stores';
import { radius, spacing } from '@/theme';
import { createAcceleratedClock, SimulationSpeed } from '@/utils';

const SPEEDS: SimulationSpeed[] = [1, 5, 10, 30];

type ShowcaseMode = 'standard' | 'campus_pool' | 'timely';
type MapStateMode = 'default' | 'geo_route_demo' | 'missing_route' | 'missing_credentials' | 'offline_fallback';

export default function TrackingDemoShowcaseScreen() {
  const { palette } = useAppTheme();
  const orders = useOrderStore((s) => s.orders);

  const [showcaseMode, setShowcaseMode] = useState<ShowcaseMode>('standard');
  const [mapStateMode, setMapStateMode] = useState<MapStateMode>('default');
  const [clock] = useState(() => createAcceleratedClock(Date.now() - 8 * 60 * 1000, 1));
  const [speed, setSpeed] = useState<SimulationSpeed>(1);
  const [paused, setPaused] = useState(false);
  const [scenarioId, setScenarioId] = useState<TrackingScenarioId>('normal_immediate');
  const [tick, setTick] = useState(0);

  const baseOrder: Order = useMemo(() => {
    const existing = orders.find((o) => o.status !== 'CANCELLED') ?? orders[0];
    const rest = demoRepository.getRestaurants()[0];
    const loc = demoRepository.getCampusLocations()[0];
    const nowIso = new Date(Date.now() - 8 * 60 * 1000).toISOString();
    const targetIso = new Date(Date.now() + 22 * 60 * 1000).toISOString();

    const fallback: Order = existing && existing.status !== 'CANCELLED'
      ? existing
      : {
          id: 'ZF-SHOWCASE-17A2',
          submissionAttemptId: 'showcase-attempt-1',
          restaurantId: rest.id,
          restaurantName: rest.name,
          items: [],
          appliedCoupon: null,
          bill: calculateCartBill([], null, rest.id),
          deliveryLocation: loc,
          deliveryPreference: {
            mode: 'standard',
            leaveAtDoor: false,
            avoidCalling: false,
            campusLocationId: loc.id,
          },
          deliveryMode: 'STANDARD',
          deliveryTiming: 'IMMEDIATE',
          paymentMethod: {
            id: 'demo-upi',
            type: 'demo_upi',
            title: 'Demo UPI',
            subtitle: 'Showcase simulation',
            iconName: 'qr-code-outline',
            isSimulated: true,
          },
          paymentStatus: 'SUCCESS',
          status: 'OUT_FOR_DELIVERY',
          placedAtIso: nowIso,
          estimatedEtaMinutes: 18,
          orderSource: 'zestflow_mobile_prototype',
          isDemoData: true,
        };

    if (showcaseMode === 'campus_pool') {
      return {
        ...fallback,
        deliveryMode: 'CAMPUS_POOL',
        deliveryPreference: { ...fallback.deliveryPreference, mode: 'campus_pool' },
        poolingSavingsPaise: 2500,
      };
    }
    if (showcaseMode === 'timely') {
      return {
        ...fallback,
        deliveryMode: 'STANDARD',
        deliveryTiming: 'SCHEDULED',
        deliveryPreference: { ...fallback.deliveryPreference, mode: 'timely' },
        requestedDeliveryIso: targetIso,
        estimatedArrivalWindow: {
          startIso: nowIso,
          endIso: targetIso,
          label: '12:55 PM – 1:05 PM',
        },
        estimatedPrepStartIso: nowIso,
      };
    }
    return {
      ...fallback,
      deliveryMode: 'STANDARD',
      deliveryTiming: 'IMMEDIATE',
    };
  }, [orders, showcaseMode]);

  const restaurant = useMemo(
    () => demoRepository.getRestaurantById(baseOrder.restaurantId),
    [baseOrder.restaurantId],
  );

  const snapshot = useMemo(() => {
    void tick;
    return demoTrackingService.getTrackingSnapshot(baseOrder, clock, scenarioId);
  }, [baseOrder, clock, scenarioId, tick]);

  const geoViewModel = useMemo(() => {
    const forceUnavailable = mapStateMode === 'offline_fallback';
    const baseVm = buildGeographicTrackingViewModel(
      baseOrder,
      snapshot,
      restaurant,
      forceUnavailable,
    );

    if (mapStateMode === 'missing_credentials') {
      return {
        ...baseVm,
        mapConfig: {
          ...baseVm.mapConfig,
          mapsApiKeyConfigured: false,
          activeMode: 'offline_schematic_demo' as const,
          statusMessage:
            'Showcase: Missing Google Maps API credentials. Showing explicit offline schematic fallback.',
        },
        geoRoute: null,
      };
    }

    if (mapStateMode === 'missing_route') {
      return {
        ...baseVm,
        geoRoute: null,
        mapConfig: {
          ...baseVm.mapConfig,
          statusMessage:
            'Showcase: Map tiles configured, but actual road geometry is unavailable.',
        },
      };
    }

    if (mapStateMode === 'geo_route_demo') {
      const pickup = { latitude: 12.9716, longitude: 77.5946 };
      const dropoff = { latitude: 12.9762, longitude: 77.6012 };
      return {
        ...baseVm,
        geoRoute: {
          routeId: 'showcase-geo-route-1',
          provider: 'backend_routing_service' as const,
          activeCoordinates: [
            pickup,
            { latitude: 12.9739, longitude: 77.5979 },
            dropoff,
          ],
          completedCoordinates: [pickup],
          stops: [
            {
              id: 'pickup',
              kind: 'restaurant_pickup' as const,
              label: baseOrder.restaurantName,
              coordinate: pickup,
              sequenceOrder: 0,
              isCompleted: true,
              isAnonymized: false,
            },
            {
              id: 'dropoff',
              kind: 'customer_destination' as const,
              label: baseOrder.deliveryLocation.label,
              coordinate: dropoff,
              sequenceOrder: 1,
              isCompleted: false,
              isAnonymized: false,
            },
          ],
          totalDistanceMeters: 2150,
          remainingDistanceMeters: 1400,
          isSimulatedOnRoads: true,
        },
      };
    }

    return baseVm;
  }, [baseOrder, mapStateMode, restaurant, snapshot]);

  return (
    <ScreenContainer edges={['top', 'bottom']} backgroundColor={palette.background.secondary}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <AppText variant="h3" color={palette.text.primary}>
            Tracking Demo Controls
          </AppText>
          <AppButton label="Back" variant="secondary" onPress={() => router.back()} />
        </View>

        <View
          style={[
            styles.section,
            { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
          ]}
        >
          <AppText variant="subtitle" color={palette.text.primary}>
            Order Innovation Mode
          </AppText>
          <View style={styles.chipRow}>
            {(
              [
                ['standard', 'Standard'],
                ['campus_pool', 'Campus Pool'],
                ['timely', 'Timely Order'],
              ] as const
            ).map(([id, label]) => {
              const active = showcaseMode === id;
              return (
                <AnimatedPressable
                  key={id}
                  onPress={() => setShowcaseMode(id)}
                  style={[
                    styles.chip,
                    { backgroundColor: active ? palette.brand.primary : palette.surface.muted },
                  ]}
                  testID={`showcase-mode-${id}`}
                >
                  <AppText
                    variant="captionBold"
                    color={active ? palette.text.inverse : palette.text.primary}
                  >
                    {label}
                  </AppText>
                </AnimatedPressable>
              );
            })}
          </View>

          <AppText variant="subtitle" color={palette.text.primary}>
            Map & Credential State
          </AppText>
          <View style={styles.chipRow}>
            {(
              [
                ['default', 'Auto Config'],
                ['geo_route_demo', 'Geo Route'],
                ['missing_route', 'Missing Route'],
                ['missing_credentials', 'Missing Key'],
                ['offline_fallback', 'Offline Fallback'],
              ] as const
            ).map(([id, label]) => {
              const active = mapStateMode === id;
              return (
                <AnimatedPressable
                  key={id}
                  onPress={() => setMapStateMode(id)}
                  style={[
                    styles.chip,
                    { backgroundColor: active ? palette.brand.primary : palette.surface.muted },
                  ]}
                  testID={`showcase-map-state-${id}`}
                >
                  <AppText
                    variant="captionBold"
                    color={active ? palette.text.inverse : palette.text.primary}
                  >
                    {label}
                  </AppText>
                </AnimatedPressable>
              );
            })}
          </View>
        </View>

        <GeographicTrackingMap
          viewModel={geoViewModel}
          snapshot={snapshot}
          restaurantName={baseOrder.restaurantName}
          destinationLabel={baseOrder.deliveryLocation.label}
          isRiderActive={!paused && geoViewModel.shouldShowRiderMovement}
          onRetryConnection={() => setTick((t) => t + 1)}
        />

        <TimelyOrderingMapBanner order={baseOrder} snapshot={snapshot} />
        <CampusPoolingMapCard order={baseOrder} snapshot={snapshot} />

        <LiveETACard
          status={snapshot.status}
          etaMinutes={snapshot.etaMinutes}
          arrivalWindowLabel={snapshot.arrivalWindowLabel}
          scheduledRisk={snapshot.scheduledRisk}
        />

        <DeliveryUpdateBanner
          message={snapshot.bannerMessage}
          freshnessAtRisk={snapshot.freshnessAtRisk}
          freshnessExposureMinutes={snapshot.freshnessExposureMinutes}
          freshnessLimitMinutes={snapshot.freshnessLimitMinutes}
        />

        <TrackingBottomSheet
          order={baseOrder}
          snapshot={snapshot}
          onOpenHelp={() => router.push('/help')}
        />

        <View
          style={[
            styles.section,
            { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
          ]}
        >
          <AppText variant="subtitle" color={palette.text.primary}>
            Simulation Speed ({speed}×)
          </AppText>
          <View style={styles.chipRow}>
            {SPEEDS.map((s) => (
              <AnimatedPressable
                key={s}
                onPress={() => {
                  clock.setSpeed(s);
                  setSpeed(s);
                  setTick((t) => t + 1);
                }}
                style={[
                  styles.chip,
                  { backgroundColor: speed === s ? palette.brand.primary : palette.surface.muted },
                ]}
              >
                <AppText
                  variant="captionBold"
                  color={speed === s ? palette.text.inverse : palette.text.primary}
                >
                  {s}×
                </AppText>
              </AnimatedPressable>
            ))}
          </View>

          <View style={styles.chipRow}>
            <AppButton
              label={paused ? 'Resume' : 'Pause'}
              variant="secondary"
              onPress={() => {
                if (paused) clock.resume();
                else clock.pause();
                setPaused(!paused);
                setTick((t) => t + 1);
              }}
            />
            <AppButton
              label="+5 Mins"
              onPress={() => {
                clock.advanceByMs(5 * 60 * 1000);
                setTick((t) => t + 1);
              }}
            />
          </View>
        </View>

        <View
          style={[
            styles.section,
            { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
          ]}
        >
          <AppText variant="subtitle" color={palette.text.primary}>
            Tracking Scenarios
          </AppText>
          {TRACKING_SCENARIO_LIST.map((sc) => {
            const active = scenarioId === sc.id;
            return (
              <AnimatedPressable
                key={sc.id}
                onPress={() => {
                  setScenarioId(sc.id);
                  setTick((t) => t + 1);
                }}
                style={[
                  styles.scenarioRow,
                  {
                    borderColor: active ? palette.brand.primary : palette.border.subtle,
                    backgroundColor: active ? palette.surface.warmTint : 'transparent',
                  },
                ]}
              >
                <AppText variant="bodySmall" color={palette.text.primary}>
                  {sc.label}
                </AppText>
              </AnimatedPressable>
            );
          })}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  section: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  chipRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  scenarioRow: {
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
  },
});
