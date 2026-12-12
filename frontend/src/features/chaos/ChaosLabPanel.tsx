import { useState } from 'react';
import { FlameKindling, Layers, TimerReset, TrafficCone } from 'lucide-react';
import {
  ApiError,
  injectKitchenDelay,
  injectTraffic,
  spawnPoolOrder,
} from '../../services/apiClient';
import type { SimulationSnapshot } from '../../types/simulation';

interface ChaosLabPanelProps {
  snapshot: SimulationSnapshot | null;
  selectedRiderId?: string;
  selectedSegmentIndex?: number;
  onSelectRider?: (riderId: string) => void;
  onSelectSegmentIndex?: (segmentIndex: number) => void;
}

export function ChaosLabPanel({
  snapshot,
  selectedRiderId: controlledRiderId,
  selectedSegmentIndex: controlledSegmentIdx,
  onSelectRider,
  onSelectSegmentIndex,
}: ChaosLabPanelProps) {
  const activeRiders =
    snapshot?.riders.filter(
      (r) => r.state !== 'IDLE' && r.segment_traffic_multipliers.length > 0,
    ) ?? [];
  const eligibleKitchenOrders =
    snapshot?.orders.filter(
      (o) => o.state === 'KOT_FIRED_PREPARING' || o.state === 'RIDER_WAITING_AT_RESTAURANT',
    ) ?? [];

  const [internalRiderId, setInternalRiderId] = useState('');
  const [internalSegmentIndex, setInternalSegmentIndex] = useState(0);
  const [trafficMultiplier, setTrafficMultiplier] = useState(3.0);

  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [delayMinutes, setDelayMinutes] = useState(5);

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

  const resolvedOrder =
    eligibleKitchenOrders.find((o) => o.order_id === selectedOrderId) ?? eligibleKitchenOrders[0];

  const runChaosAction = async (
    key: string,
    action: () => Promise<{ message?: string; order_id?: string }>,
    successFormatter: (res: { message?: string; order_id?: string }) => string,
  ): Promise<void> => {
    setPendingAction(key);
    setFeedback(null);
    try {
      const res = await action();
      setFeedback({ type: 'success', text: successFormatter(res) });
    } catch (error) {
      if (error instanceof ApiError) {
        setFeedback({ type: 'error', text: error.message });
      } else {
        setFeedback({
          type: 'error',
          text: error instanceof Error ? error.message : 'Chaos action failed',
        });
      }
    } finally {
      setPendingAction(null);
    }
  };

  const handleTrafficSubmit = (): void => {
    if (!resolvedRider) {
      return;
    }
    void runChaosAction(
      'traffic',
      () =>
        injectTraffic({
          rider_id: resolvedRider.rider_id,
          route_version: resolvedRider.route_version,
          segment_index: clampedSegmentIdx,
          traffic_multiplier: trafficMultiplier,
        }),
      (res) => res.message ?? 'Traffic multiplier applied',
    );
  };

  const handleKitchenDelaySubmit = (): void => {
    if (!resolvedOrder) {
      return;
    }
    void runChaosAction(
      'delay',
      () =>
        injectKitchenDelay({
          order_id: resolvedOrder.order_id,
          delay_minutes: delayMinutes,
        }),
      (res) => res.message ?? 'Kitchen delay applied',
    );
  };

  const handleSpawnPoolOrder = (): void => {
    void runChaosAction(
      'pool',
      () =>
        spawnPoolOrder({
          restaurant_id: 'REST_MEHFIL',
          menu_item_id: 'ITEM_MEHFIL_CHICKEN_BIRYANI',
          location_id: 'LOC_HOSTEL_GATE_2',
          target_time: null,
        }),
      (res) => {
        const typed = res as { order_id?: string; rider_id?: string | null; is_pooled?: boolean };
        return `Spawned ${typed.order_id ?? 'order'} (pooled: ${String(Boolean(typed.is_pooled))}, rider: ${typed.rider_id ?? 'unassigned'})`;
      },
    );
  };

  return (
    <section
      aria-label="Chaos Laboratory"
      className="rounded-xl border border-neutral-200 bg-white p-4 space-y-4"
    >
      <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
        <div className="flex items-center gap-2">
          <FlameKindling className="h-4 w-4 text-[#FC8019]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-neutral-900">Chaos Laboratory</h2>
        </div>
        <button
          type="button"
          disabled={pendingAction !== null || snapshot === null}
          onClick={handleSpawnPoolOrder}
          className="inline-flex items-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-900 hover:bg-orange-100 disabled:opacity-50"
        >
          <Layers className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
          {pendingAction === 'pool' ? 'Spawning...' : 'Spawn Pool Order'}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-800">
            <TrafficCone className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
            <span>Traffic Injection</span>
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
                value={String(clampedSegmentIdx)}
                disabled={!resolvedRider}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setInternalSegmentIndex(next);
                  onSelectSegmentIndex?.(next);
                }}
                className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-2 py-1 text-xs text-neutral-900 disabled:bg-neutral-100 disabled:text-neutral-400"
              >
                {resolvedRider ? (
                  resolvedRider.segment_traffic_multipliers.map((_, idx) => (
                    <option key={idx} value={String(idx)}>
                      Seg {String(idx)}
                    </option>
                  ))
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
                max={10}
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

          <button
            type="button"
            disabled={!resolvedRider || pendingAction !== null}
            onClick={handleTrafficSubmit}
            className="w-full rounded-md bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800 disabled:bg-neutral-300 disabled:text-neutral-500"
          >
            {pendingAction === 'traffic' ? 'Applying...' : 'Inject Traffic'}
          </button>
        </div>

        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-800">
            <TimerReset className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
            <span>Kitchen Delay</span>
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
                      {order.order_id}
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
                max={60}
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
