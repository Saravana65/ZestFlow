import { fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SIM_START_MS } from '../mock-server/fixtures';
import { MockSimulationEngine } from '../mock-server/simulationEngine';
import { LiveTrackingPage } from '../src/features/map/LiveTrackingPage';
import {
  buildRouteSegments,
  classifyTrafficMultiplier,
  computeBearingDeg,
  deduplicateLocationMarkers,
  interpolateAlongRoute,
  interpolateCoordinate,
  shortestAngleLerp,
} from '../src/features/map/mapUtils';
import { useAnimatedRiders } from '../src/features/map/useAnimatedRiders';
import { SimulationLabPage } from '../src/features/telemetry/SimulationLabPage';
import * as apiClient from '../src/services/apiClient';
import type { RiderSnapshot } from '../src/types/simulation';

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="leaflet-map">{children}</div>
  ),
  TileLayer: () => <div data-testid="tile-layer" />,
  Polyline: ({
    children,
    eventHandlers,
  }: {
    children?: React.ReactNode;
    eventHandlers?: { click?: () => void };
  }) => (
    <div
      data-testid="route-polyline"
      onClick={() => {
        eventHandlers?.click?.();
      }}
    >
      {children}
    </div>
  ),
  Marker: ({
    children,
    eventHandlers,
  }: {
    children?: React.ReactNode;
    eventHandlers?: { click?: () => void };
  }) => (
    <div
      data-testid="map-marker"
      onClick={() => {
        eventHandlers?.click?.();
      }}
    >
      {children}
    </div>
  ),
  Popup: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  useMap: () => ({
    invalidateSize: vi.fn(),
    getContainer: () => document.createElement('div'),
    setView: vi.fn(),
    fitBounds: vi.fn(),
    panTo: vi.fn(),
  }),
  useMapEvents: () => ({}),
}));

describe('Phase 4 map utilities and animation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('classifies traffic multiplier boundaries accurately', () => {
    expect(classifyTrafficMultiplier(1.0).level).toBe('normal');
    expect(classifyTrafficMultiplier(1.49).level).toBe('normal');
    expect(classifyTrafficMultiplier(1.5).level).toBe('moderate');
    expect(classifyTrafficMultiplier(2.99).level).toBe('moderate');
    expect(classifyTrafficMultiplier(3.0).level).toBe('heavy');
    expect(classifyTrafficMultiplier(4.5).level).toBe('heavy');
  });

  it('generates route segments with route_version keys and returns empty for IDLE riders', () => {
    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    const snap = engine.getSnapshot();
    const r1 = snap.riders.find((r) => r.rider_id === 'R1');
    const r2 = snap.riders.find((r) => r.rider_id === 'R2');

    expect(r1).toBeDefined();
    expect(r2).toBeDefined();

    const r1Segments = buildRouteSegments(r1 as RiderSnapshot);
    expect(r1Segments).toHaveLength((r1?.route_coords.length ?? 1) - 1);
    expect(r1Segments[0]?.key).toBe(`R1-v${String(r1?.route_version)}-seg0`);

    expect(buildRouteSegments(r2 as RiderSnapshot)).toEqual([]);
  });

  it('interpolates coordinates without extrapolating and wraps bearings cleanly', () => {
    expect(interpolateCoordinate([17.5, 78.6], [17.6, 78.7], 0.5)).toEqual([17.55, 78.65]);
    expect(interpolateCoordinate([17.5, 78.6], [17.6, 78.7], 2.5)).toEqual([17.6, 78.7]);
    expect(interpolateCoordinate([17.5, 78.6], [17.6, 78.7], -1)).toEqual([17.5, 78.6]);

    const midBearing = shortestAngleLerp(350, 10, 0.5);
    expect(midBearing).toBeCloseTo(0, 5);
  });

  it('follows L-shaped road corners via route-aware interpolation without cutting across blocks', () => {
    const lRoute: [number, number][] = [
      [17.5, 78.6],
      [17.51, 78.6], // goes due North
      [17.51, 78.61], // turns 90 deg East
    ];

    // At t=0.5 between progress 0.5 (halfway North) and 1.5 (halfway East),
    // scalar progress is 1.0 (exact corner [17.51, 78.6]), NOT [17.5075, 78.6025] shortcut!
    const atCorner = interpolateAlongRoute(lRoute, 0.5, 1.5, 0.5);
    expect(atCorner).not.toBeNull();
    expect(atCorner?.coords[0]).toBeCloseTo(17.51, 6);
    expect(atCorner?.coords[1]).toBeCloseTo(78.6, 6);

    // At t=0.75, scalar progress is 1.25 (on East segment), bearing ~ 90 deg
    const onEastSeg = interpolateAlongRoute(lRoute, 0.5, 1.5, 0.75);
    expect(onEastSeg?.coords[0]).toBeCloseTo(17.51, 6);
    expect(onEastSeg?.coords[1]).toBeCloseTo(78.6025, 6);
    const route1 = lRoute[1];
    const route2 = lRoute[2];
    if (!route1 || !route2) {
      throw new Error('Expected L-shaped route coordinates');
    }
    expect(onEastSeg?.bearing).toBeCloseTo(computeBearingDeg(route1, route2), 2);

    // Clamps t > 1 and never extrapolates past toProgress
    const clamped = interpolateAlongRoute(lRoute, 0.5, 1.5, 3.0);
    expect(clamped?.coords[0]).toBeCloseTo(17.51, 6);
    expect(clamped?.coords[1]).toBeCloseTo(78.605, 6);
  });

  it('deduplicates markers sharing identical coordinates', () => {
    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    engine.createOrder({
      restaurant: 'Mehfil Biryani',
      food_item: 'Veg Zafrani Biryani',
      location: 'Hostel Gate 2',
      target_time: null,
    });
    const snap = engine.getSnapshot();
    const { restaurants } = deduplicateLocationMarkers(snap.orders);

    const mehfilPin = restaurants.find((p) => p.label === 'Mehfil Biryani');
    expect(mehfilPin?.orderIds.length).toBeGreaterThanOrEqual(2);
  });

  it('stops interpolation when stale and cancels animation frames on unmount', () => {
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => undefined);
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 42);

    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    const snap = engine.getSnapshot();

    const { result, rerender, unmount } = renderHook(
      ({ riders, isStale }: { riders: RiderSnapshot[]; isStale: boolean }) =>
        useAnimatedRiders(riders, isStale),
      { initialProps: { riders: snap.riders, isStale: false } },
    );

    expect(Object.keys(result.current)).toHaveLength(2);

    rerender({ riders: snap.riders, isStale: true });
    expect(result.current['R1']?.coords).toEqual([snap.riders[0]?.lat, snap.riders[0]?.lon]);

    unmount();
    expect(cancelSpy).toHaveBeenCalled();
  });

  it('synchronizes rider selection between map and Simulation Lab panels', () => {
    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    const snap = engine.getSnapshot();

    render(
      <SimulationLabPage
        snapshot={snap}
        connectionStatus="connected"
        isLiveDataInterrupted={false}
      />,
    );

    expect(screen.getByTestId('leaflet-map')).toBeInTheDocument();

    const riderSelect = screen.getByLabelText<HTMLSelectElement>('Selected Rider');
    expect(riderSelect.value).toBe('R1');

    fireEvent.change(riderSelect, { target: { value: 'R2' } });
    expect(riderSelect.value).toBe('R2');
  });

  it('renders customer Live Tracking with progress timeline, handles unassigned riders, and omits chaos/cost telemetry', async () => {
    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    const snap = engine.getSnapshot();
    vi.spyOn(apiClient, 'fetchOrders').mockResolvedValue(engine.getOrders({}));
    vi.spyOn(apiClient, 'fetchOrderDetail').mockResolvedValue(engine.getOrderDetail('ORD_101'));

    render(
      <LiveTrackingPage
        initialOrderId="ORD_101"
        snapshot={snap}
        connectionStatus="connected"
        isLiveDataInterrupted={false}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Paneer Tikka Roll')).toBeInTheDocument();
    });

    expect(screen.getByText('Awaiting assignment')).toBeInTheDocument();
    expect(
      screen.getByText('Live rider tracking will begin after rider assignment.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Scheduled delivery timeline')).toBeInTheDocument();
    expect(screen.queryByText(/Actual Cost/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Chaos Laboratory/i)).not.toBeInTheDocument();
  });
});
