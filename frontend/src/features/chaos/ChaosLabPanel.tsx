import { useRef, useState } from 'react';
import {
  FlameKindling,
  Layers,
  Pause,
  Play,
  RotateCcw,
  TimerReset,
  TrafficCone,
  Zap,
} from 'lucide-react';
import { useAsyncData } from '../../hooks/useAsyncData';
import type { SnapshotEvent } from '../../hooks/useSnapshotEvents';
import {
  ApiError,
  createOrder,
  fetchRestaurants,
  injectKitchenDelay,
  injectTraffic,
  pauseSimulation,
  resetSimulation,
  spawnPoolOrder,
  startSimulation,
} from '../../services/apiClient';
import { useLocationStore } from '../../store/locationStore';
import type { SimulationSnapshot } from '../../types/simulation';
import { formatMinutes, formatSimClock } from '../../utils/formatters';
import { captureDisruptionBaseline, type DisruptionBaseline } from './disruptionAnalytics';

interface ChaosLabPanelProps {
  snapshot: SimulationSnapshot | null;
  selectedRiderId?: string;
  selectedSegmentIndex?: number;
  onSelectRider?: (riderId: string) => void;
  onSelectSegmentIndex?: (segmentIndex: number) => void;
  onBeforeDisruption?: (baseline: DisruptionBaseline) => void;
  onRequestEvent?: (event: SnapshotEvent) => void;
  onSimulationReset?: () => void;
}

const TRAFFIC_PRESETS = [
  { label: '1.0x', value: 1.0 },
  { label: '1.5x', value: 1.5 },
  { label: '2.0x', value: 2.0 },
  { label: '3.0x', value: 3.0 },
] as const;

const DELAY_PRESETS = [5, 10, 15] as const;

export function ChaosLabPanel({
  snapshot,
  selectedRiderId: controlledRiderId,
  selectedSegmentIndex: controlledSegmentIdx,
  onSelectRider,
  onSelectSegmentIndex,
  onBeforeDisruption,
  onRequestEvent,
  onSimulationReset,
}: ChaosLabPanelProps) {
  const activeRiders =
    snapshot?.riders.filter(
      (r) => r.state !== 'IDLE' && r.segment_traffic_multipliers.length > 0,
    ) ?? [];
  const eligibleKitchenOrders =
    snapshot?.orders.filter(
      (o) =>
        o.state === 'KOT_FIRED_PREPARING' ||
        o.state === 'RIDER_WAITING_AT_RESTAURANT' ||
        o.state === 'SCHEDULED_HOLD',
    ) ?? [];

  const locations = useLocationStore((s) => s.locations);
  const restaurantsQuery = useAsyncData('chaos-restaurants', (signal) =>
    fetchRestaurants({ availableOnly: true }, { signal }),
  );
  const restaurants = restaurantsQuery.data?.restaurants ?? [];

  const [internalRiderId, setInternalRiderId] = useState('');
  const [internalSegmentIndex, setInternalSegmentIndex] = useState(0);
  const [segmentInvalidated, setSegmentInvalidated] = useState(false);
  const [trafficMultiplier, setTrafficMultiplier] = useState(3.0);

  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [delayMinutes, setDelayMinutes] = useState(5);

  const [poolRestaurantId, setPoolRestaurantId] = useState('');
  const [poolLocationId, setPoolLocationId] = useState('');
  const [surgeCount, setSurgeCount] = useState<2 | 3 | 4>(3);
  const [surgeArmed, setSurgeArmed] = useState(false);
  const [resetArmed, setResetArmed] = useState(false);

  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const effectiveRiderId = controlledRiderId ?? internalRiderId;
  const effectiveSegmentIdx = controlledSegmentIdx ?? internalSegmentIndex;

  const resolvedRider =
    activeRiders.find((r) => r.rider_id === effectiveRiderId) ?? activeRiders[0];
  const maxSegmentIdx = resolvedRider
    ? Math.max(0, resolvedRider.segment_traffic_multipliers.length - 1)
    : 0;
  const clampedSegmentIdx = Math.min(effectiveSegmentIdx, maxSegmentIdx);
  const currentSegmentMult = resolvedRider
    ? (resolvedRider.segment_traffic_multipliers[clampedSegmentIdx] ?? 1.0)
    : null;

  const resolvedOrder =
    eligibleKitchenOrders.find((o) => o.order_id === selectedOrderId) ?? eligibleKitchenOrders[0];

  const resolvedRestaurant =
    restaurants.find((r) => r.restaurant_id === poolRestaurantId) ?? restaurants[0];
  const resolvedLocation = locations.find((l) => l.location_id === poolLocationId) ?? locations[0];

  const requestCounterRef = useRef(0);

  const emitRequestEvent = (msg: string, suffix: string): void => {
    if (!onRequestEvent) return;
    requestCounterRef.current += 1;
    const simTime = snapshot?.sim_time ?? 'pending';
    onRequestEvent({
      id: `${simTime}-req-${suffix}-${String(requestCounterRef.current)}`,
      simTime,
      message: msg,
      source: 'REQUEST',
    });
  };

  const runChaosAction = async (
    key: string,
    baselineOpts: { eventLabel: string; riderId?: string; segmentIndex?: number; orderId?: string },
    action: () => Promise<{ message?: string; order_id?: string }>,
    successFormatter: (res: { message?: string; order_id?: string }) => string,
  ): Promise<void> => {
    if (pendingAction !== null) return;
    if (snapshot && onBeforeDisruption) {
      onBeforeDisruption(captureDisruptionBaseline(snapshot, baselineOpts));
    }
    setPendingAction(key);
    setFeedback(null);
    try {
      const res = await action();
      const msg = successFormatter(res);
      setFeedback({ type: 'success', text: msg });
      emitRequestEvent(msg, `${key}-ok`);
    } catch (error) {
      if (error instanceof ApiError) {
        setFeedback({ type: 'error', text: error.message });
        emitRequestEvent(
          `${baselineOpts.eventLabel} rejected (${String(error.status)})`,
          `${key}-err`,
        );
        if (error.status === 409 && key === 'traffic') {
          setSegmentInvalidated(true);
        }
      } else {
        const msg = error instanceof Error ? error.message : 'Chaos action failed';
        setFeedback({ type: 'error', text: msg });
        emitRequestEvent(`${baselineOpts.eventLabel} failed`, `${key}-fail`);
      }
    } finally {
      setPendingAction(null);
    }
  };

  const handleTrafficSubmit = (): void => {
    if (!resolvedRider || pendingAction !== null) {
      return;
    }
    if (
      !Number.isFinite(trafficMultiplier) ||
      trafficMultiplier < 1.0 ||
      trafficMultiplier > 50.0
    ) {
      setFeedback({ type: 'error', text: 'Traffic multiplier must be between 1.0 and 50.0.' });
      return;
    }
    emitRequestEvent(
      `Traffic requested: ${resolvedRider.rider_id} seg ${String(clampedSegmentIdx)} → ${trafficMultiplier.toFixed(1)}x`,
      'traffic-req',
    );
    void runChaosAction(
      'traffic',
      {
        eventLabel: `Traffic ${trafficMultiplier.toFixed(1)}x on ${resolvedRider.rider_id} seg ${String(clampedSegmentIdx)}`,
        riderId: resolvedRider.rider_id,
        segmentIndex: clampedSegmentIdx,
      },
      () =>
        injectTraffic({
          rider_id: resolvedRider.rider_id,
          route_version: resolvedRider.route_version,
          segment_index: clampedSegmentIdx,
          traffic_multiplier: trafficMultiplier,
        }),
      (res) => res.message ?? 'Route unchanged after disruption.',
    );
  };

  const handleKitchenDelaySubmit = (): void => {
    if (!resolvedOrder || pendingAction !== null) {
      return;
    }
    if (!Number.isFinite(delayMinutes) || delayMinutes <= 0 || delayMinutes > 180) {
      setFeedback({ type: 'error', text: 'Kitchen delay must be between 1 and 180 minutes.' });
      return;
    }
    emitRequestEvent(
      `Kitchen delay requested: ${resolvedOrder.order_id} +${String(delayMinutes)}m`,
      'delay-req',
    );
    void runChaosAction(
      'delay',
      {
        eventLabel: `Kitchen delay +${String(delayMinutes)}m on ${resolvedOrder.order_id}`,
        orderId: resolvedOrder.order_id,
      },
      () =>
        injectKitchenDelay({
          order_id: resolvedOrder.order_id,
          delay_minutes: delayMinutes,
        }),
      (res) => res.message ?? 'Kitchen delay applied',
    );
  };

  const handleSpawnPoolOrder = (): void => {
    if (pendingAction !== null) return;
    const payload =
      resolvedRestaurant && resolvedLocation
        ? {
            restaurant_id: resolvedRestaurant.restaurant_id,
            restaurant: resolvedRestaurant.name,
            food_item: 'Chicken Dum Biryani',
            location_id: resolvedLocation.location_id,
            location: resolvedLocation.gate_name,
            target_time: null,
          }
        : {
            restaurant: 'Mehfil Biryani',
            food_item: 'Chicken Dum Biryani',
            location: 'Hostel Gate 2',
            target_time: null,
          };
    void runChaosAction(
      'pool',
      { eventLabel: `Pool order (${payload.restaurant} → ${payload.location})` },
      () => spawnPoolOrder(payload),
      (res) => {
        const typed = res as { order_id?: string; rider_id?: string | null; is_pooled?: boolean };
        return `Spawned ${typed.order_id ?? 'order'} (pooled: ${String(Boolean(typed.is_pooled))}, rider: ${typed.rider_id ?? 'unassigned'})`;
      },
    );
  };

  const handleSurgeExecute = async (): Promise<void> => {
    if (pendingAction !== null) return;
    setSurgeArmed(false);
    if (snapshot && onBeforeDisruption) {
      onBeforeDisruption(
        captureDisruptionBaseline(snapshot, { eventLabel: `Surge (${String(surgeCount)} orders)` }),
      );
    }
    setPendingAction('surge');
    setFeedback(null);
    emitRequestEvent(`Surge simulation requested (${String(surgeCount)} orders)`, 'surge-req');
    const createdIds: string[] = [];
    try {
      for (let i = 0; i < surgeCount; i += 1) {
        const rest = restaurants[i % Math.max(1, restaurants.length)];
        const loc = locations[i % Math.max(1, locations.length)];
        const res = await createOrder(
          rest && loc
            ? {
                restaurant_id: rest.restaurant_id,
                restaurant: rest.name,
                food_item: 'Chicken Dum Biryani',
                location_id: loc.location_id,
                location: loc.gate_name,
                target_time: null,
              }
            : {
                restaurant: 'Mehfil Biryani',
                food_item: 'Chicken Dum Biryani',
                location: 'Hostel Gate 2',
                target_time: null,
              },
        );
        createdIds.push(res.order_id);
      }
      const msg = `Surge created ${String(createdIds.length)} orders: ${createdIds.join(', ')}`;
      setFeedback({ type: 'success', text: msg });
      emitRequestEvent(msg, 'surge-ok');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Surge order creation failed';
      setFeedback({ type: 'error', text: msg });
      emitRequestEvent(`Surge error: ${msg}`, 'surge-err');
    } finally {
      setPendingAction(null);
    }
  };

  const handleSimControl = async (mode: 'start' | 'pause' | 'reset'): Promise<void> => {
    if (pendingAction !== null) return;
    setPendingAction(mode);
    setFeedback(null);
    try {
      const res =
        mode === 'start'
          ? await startSimulation()
          : mode === 'pause'
            ? await pauseSimulation()
            : await resetSimulation();
      if (mode === 'reset') {
        setResetArmed(false);
        onSimulationReset?.();
      }
      setFeedback({
        type: 'success',
        text: `Simulation ${mode}: ${res.running ? 'running' : 'paused'} (${formatSimClock(res.sim_time)})`,
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : `Simulation ${mode} failed`,
      });
    } finally {
      setPendingAction(null);
    }
  };

  return (
    <section
      aria-label="Chaos Laboratory"
      className="rounded-xl border border-neutral-200 bg-white p-4 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-3">
        <div className="flex items-center gap-2">
          <FlameKindling className="h-4 w-4 text-[#FC8019]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-neutral-900">Chaos Laboratory</h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={pendingAction !== null}
            onClick={() => {
              void handleSimControl('start');
            }}
            className="inline-flex items-center gap-1 rounded-md border border-[#E5E5E5] bg-white px-2.5 py-1 text-[11px] font-medium text-[#171717] hover:bg-[#F5F5F5] disabled:opacity-50"
          >
            <Play className="h-3 w-3 text-emerald-600" aria-hidden="true" />
            Start
          </button>
          <button
            type="button"
            disabled={pendingAction !== null}
            onClick={() => {
              void handleSimControl('pause');
            }}
            className="inline-flex items-center gap-1 rounded-md border border-[#E5E5E5] bg-white px-2.5 py-1 text-[11px] font-medium text-[#171717] hover:bg-[#F5F5F5] disabled:opacity-50"
          >
            <Pause className="h-3 w-3 text-amber-600" aria-hidden="true" />
            Pause
          </button>
          {!resetArmed ? (
            <button
              type="button"
              disabled={pendingAction !== null}
              onClick={() => {
                setResetArmed(true);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Reset
            </button>
          ) : (
            <div className="inline-flex items-center gap-1 rounded-md border border-red-300 bg-red-50 px-2 py-0.5 text-[11px]">
              <span className="text-red-800">Clears orders:</span>
              <button
                type="button"
                onClick={() => {
                  void handleSimControl('reset');
                }}
                className="font-semibold text-red-700 underline"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => {
                  setResetArmed(false);
                }}
                className="text-neutral-600"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Traffic Congestion Simulator */}
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-800">
              <TrafficCone className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
              <span>Traffic Injection</span>
            </div>
            {resolvedRider && (
              <span className="font-mono text-[10px] text-neutral-500">
                Cur: {currentSegmentMult?.toFixed(1) ?? '1.0'}x · ETA{' '}
                {formatMinutes(resolvedRider.live_eta_mins)}
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="chaos-rider" className="block text-[11px] text-neutral-600">
                Rider
              </label>
              <select
                id="chaos-rider"
                value={resolvedRider?.rider_id ?? ''}
                disabled={activeRiders.length === 0}
                onChange={(e) => {
                  setInternalRiderId(e.target.value);
                  setInternalSegmentIndex(0);
                  onSelectRider?.(e.target.value);
                  onSelectSegmentIndex?.(0);
                }}
                className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-2 py-1 text-xs text-neutral-900 disabled:bg-neutral-100 disabled:text-neutral-400"
              >
                {activeRiders.length === 0 ? (
                  <option value="">None</option>
                ) : (
                  activeRiders.map((rider) => (
                    <option key={rider.rider_id} value={rider.rider_id}>
                      {rider.rider_id} (v{String(rider.route_version)})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label htmlFor="chaos-segment" className="block text-[11px] text-neutral-600">
                Segment
              </label>
              <select
                id="chaos-segment"
                value={resolvedRider ? (segmentInvalidated ? '' : String(clampedSegmentIdx)) : '0'}
                disabled={!resolvedRider}
                onChange={(e) => {
                  if (e.target.value === '') return;
                  const next = Number(e.target.value);
                  setSegmentInvalidated(false);
                  setInternalSegmentIndex(next);
                  onSelectSegmentIndex?.(next);
                }}
                className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-2 py-1 text-xs text-neutral-900 disabled:bg-neutral-100 disabled:text-neutral-400"
              >
                {resolvedRider ? (
                  <>
                    {segmentInvalidated && <option value="">Select segment…</option>}
                    {resolvedRider.segment_traffic_multipliers.map((_, idx) => (
                      <option key={idx} value={String(idx)}>
                        Seg {String(idx)}
                      </option>
                    ))}
                  </>
                ) : (
                  <option value="0">—</option>
                )}
              </select>
            </div>

            <div>
              <label htmlFor="chaos-multiplier" className="block text-[11px] text-neutral-600">
                Multiplier
              </label>
              <input
                id="chaos-multiplier"
                type="number"
                min={1}
                max={50}
                step={0.5}
                disabled={!resolvedRider}
                value={trafficMultiplier}
                onChange={(e) => {
                  setTrafficMultiplier(Number(e.target.value));
                }}
                className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-2 py-1 text-xs text-neutral-900 disabled:bg-neutral-100 disabled:text-neutral-400"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {TRAFFIC_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                disabled={!resolvedRider}
                onClick={() => {
                  setTrafficMultiplier(p.value);
                }}
                className={`rounded border px-2 py-0.5 text-[10px] font-medium ${
                  trafficMultiplier === p.value
                    ? 'border-[#FC8019] bg-[#FFF3E8] text-[#FC8019]'
                    : 'border-neutral-200 bg-white text-neutral-600'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={!resolvedRider || segmentInvalidated || pendingAction !== null}
            onClick={handleTrafficSubmit}
            className="w-full rounded-md bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800 disabled:bg-neutral-300 disabled:text-neutral-500"
          >
            {pendingAction === 'traffic' ? 'Applying...' : 'Inject Traffic'}
          </button>
        </div>

        {/* Kitchen Delay Simulator */}
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-800">
              <TimerReset className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
              <span>Kitchen Delay</span>
            </div>
            {resolvedOrder && (
              <span className="font-mono text-[10px] text-neutral-500">
                Prep {formatMinutes(resolvedOrder.kpt_remaining_mins)} · Fresh{' '}
                {formatMinutes(resolvedOrder.freshness_remaining_mins)}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="chaos-order" className="block text-[11px] text-neutral-600">
                Order
              </label>
              <select
                id="chaos-order"
                value={resolvedOrder?.order_id ?? ''}
                disabled={eligibleKitchenOrders.length === 0}
                onChange={(e) => {
                  setSelectedOrderId(e.target.value);
                }}
                className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-2 py-1 text-xs text-neutral-900 disabled:bg-neutral-100 disabled:text-neutral-400"
              >
                {eligibleKitchenOrders.length === 0 ? (
                  <option value="">None</option>
                ) : (
                  eligibleKitchenOrders.map((order) => (
                    <option key={order.order_id} value={order.order_id}>
                      {order.order_id} ({order.state === 'SCHEDULED_HOLD' ? 'Sched' : 'Prep'})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label htmlFor="chaos-delay-mins" className="block text-[11px] text-neutral-600">
                Delay (mins)
              </label>
              <input
                id="chaos-delay-mins"
                type="number"
                min={1}
                max={180}
                step={1}
                disabled={!resolvedOrder}
                value={delayMinutes}
                onChange={(e) => {
                  setDelayMinutes(Number(e.target.value));
                }}
                className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-2 py-1 text-xs text-neutral-900 disabled:bg-neutral-100 disabled:text-neutral-400"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {DELAY_PRESETS.map((mins) => (
              <button
                key={mins}
                type="button"
                disabled={!resolvedOrder}
                onClick={() => {
                  setDelayMinutes(mins);
                }}
                className={`rounded border px-2 py-0.5 text-[10px] font-medium ${
                  delayMinutes === mins
                    ? 'border-[#FC8019] bg-[#FFF3E8] text-[#FC8019]'
                    : 'border-neutral-200 bg-white text-neutral-600'
                }`}
              >
                +{String(mins)}m
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={!resolvedOrder || pendingAction !== null}
            onClick={handleKitchenDelaySubmit}
            className="w-full rounded-md bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800 disabled:bg-neutral-300 disabled:text-neutral-500"
          >
            {pendingAction === 'delay' ? 'Applying...' : 'Apply Kitchen Delay'}
          </button>
        </div>
      </div>

      {/* Pooling & Controlled Surge Simulation */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-800">
            <Layers className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
            <span>Pooling Scenario</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Pool order restaurant"
              value={resolvedRestaurant?.restaurant_id ?? ''}
              onChange={(e) => {
                setPoolRestaurantId(e.target.value);
              }}
              className="rounded-md border border-neutral-300 bg-white px-2 py-1 text-xs text-neutral-900"
            >
              {restaurants.length === 0 ? (
                <option value="">Mehfil Biryani (Default)</option>
              ) : (
                restaurants.map((r) => (
                  <option key={r.restaurant_id} value={r.restaurant_id}>
                    {r.name}
                  </option>
                ))
              )}
            </select>

            <select
              aria-label="Pool order location"
              value={resolvedLocation?.location_id ?? ''}
              onChange={(e) => {
                setPoolLocationId(e.target.value);
              }}
              className="rounded-md border border-neutral-300 bg-white px-2 py-1 text-xs text-neutral-900"
            >
              {locations.length === 0 ? (
                <option value="">Hostel Gate 2 (Default)</option>
              ) : (
                locations.map((l) => (
                  <option key={l.location_id} value={l.location_id}>
                    {l.gate_name}
                  </option>
                ))
              )}
            </select>
          </div>

          <button
            type="button"
            disabled={pendingAction !== null || snapshot === null}
            onClick={handleSpawnPoolOrder}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-orange-200 bg-[#FFF3E8] px-3 py-1.5 text-xs font-semibold text-[#FC8019] hover:bg-orange-100 disabled:opacity-50"
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            {pendingAction === 'pool' ? 'Spawning...' : 'Spawn Pool Order'}
          </button>
        </div>

        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-800">
              <Zap className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
              <span>Surge Simulation</span>
            </div>
            <span className="font-mono text-[10px] text-neutral-500">
              Algo: {snapshot?.active_algorithm ?? '—'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-neutral-600">Batch size:</span>
            {([2, 3, 4] as const).map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => {
                  setSurgeCount(cnt);
                  setSurgeArmed(false);
                }}
                className={`rounded border px-2.5 py-0.5 text-[11px] font-medium ${
                  surgeCount === cnt
                    ? 'border-[#FC8019] bg-[#FFF3E8] text-[#FC8019]'
                    : 'border-neutral-200 bg-white text-neutral-700'
                }`}
              >
                {String(cnt)} orders
              </button>
            ))}
          </div>

          {!surgeArmed ? (
            <button
              type="button"
              disabled={pendingAction !== null || snapshot === null}
              onClick={() => {
                setSurgeArmed(true);
              }}
              className="w-full rounded-md border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs font-semibold text-[#171717] hover:border-[#FC8019] disabled:opacity-50"
            >
              Prepare {String(surgeCount)}-Order Surge
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pendingAction !== null}
                onClick={() => {
                  void handleSurgeExecute();
                }}
                className="flex-1 rounded-md bg-[#FC8019] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#e57112] disabled:opacity-50"
              >
                {pendingAction === 'surge'
                  ? 'Creating Surge...'
                  : `Confirm ${String(surgeCount)} Orders`}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSurgeArmed(false);
                }}
                className="rounded-md border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs text-neutral-600"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {feedback && (
        <p
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`rounded-lg px-3 py-2 text-xs ${
            feedback.type === 'success'
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {feedback.text}
        </p>
      )}
    </section>
  );
}
