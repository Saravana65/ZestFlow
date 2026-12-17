import { useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import {
  ApiError,
  createOrder,
  injectKitchenDelay,
  injectTraffic,
  spawnPoolOrder,
} from '../services/apiClient';
import { env } from '../services/env';
import { simulationSocket } from '../services/simulationSocket';
import { useSimulationStore } from '../store/simulationStore';

interface DevToolsDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function DevToolsDrawer({ open, onClose }: DevToolsDrawerProps) {
  const connectionStatus = useSimulationStore((state) => state.connectionStatus);
  const snapshot = useSimulationStore((state) => state.snapshot);
  const lastSnapshotAt = useSimulationStore((state) => state.lastSnapshotAt);
  const isStale = useSimulationStore((state) => state.isStale);
  const lastError = useSimulationStore((state) => state.lastError);

  const [actionStatus, setActionStatus] = useState<string>('No dev actions executed yet');
  const [pendingAction, setPendingAction] = useState<boolean>(false);

  if (!open) {
    return null;
  }

  const runAction = async (label: string, fn: () => Promise<unknown>): Promise<void> => {
    setPendingAction(true);
    try {
      const result = await fn();
      setActionStatus(`${label}: ${JSON.stringify(result)}`);
    } catch (error) {
      if (error instanceof ApiError) {
        setActionStatus(
          `${label} failed [${error.code} ${String(error.status)}]: ${error.message}`,
        );
      } else {
        const message = error instanceof Error ? error.message : 'Unknown error';
        setActionStatus(`${label} failed: ${message}`);
      }
    } finally {
      setPendingAction(false);
    }
  };

  const handleCreateImmediateOrder = (): void => {
    void runAction('POST /orders/create (immediate)', () =>
      createOrder({
        restaurant: 'Mehfil Biryani',
        food_item: 'Chicken Dum Biryani',
        location: 'Hostel Gate 2',
        target_time: null,
      }),
    );
  };

  const handleCreateScheduledOrder = (): void => {
    const baseMs = snapshot ? Date.parse(snapshot.sim_time) : Date.now();
    const targetIso = new Date(baseMs + 45 * 60 * 1000).toISOString();
    void runAction('POST /orders/create (scheduled)', () =>
      createOrder({
        restaurant: 'Mehfil Biryani',
        food_item: 'Mutton Biryani',
        location: 'Hostel Gate 4',
        target_time: targetIso,
      }),
    );
  };

  const handleInjectTraffic = (): void => {
    const activeRider = snapshot?.riders.find((r) => r.state !== 'IDLE');
    const riderId = activeRider?.rider_id ?? 'R1';
    const routeVersion = activeRider?.route_version ?? 1;
    void runAction('POST /chaos/traffic', () =>
      injectTraffic({
        rider_id: riderId,
        route_version: routeVersion,
        segment_index: 0,
        traffic_multiplier: 3.0,
      }),
    );
  };

  const handleInjectKitchenDelay = (): void => {
    const eligibleOrder = snapshot?.orders.find(
      (o) => o.state === 'KOT_FIRED_PREPARING' || o.state === 'RIDER_WAITING_AT_RESTAURANT',
    );
    const orderId = eligibleOrder?.order_id ?? 'ORD_101';
    void runAction('POST /chaos/kitchen-delay', () =>
      injectKitchenDelay({
        order_id: orderId,
        delay_minutes: 5,
      }),
    );
  };

  const handleSpawnPoolOrder = (): void => {
    void runAction('POST /chaos/spawn-pool-order', () =>
      spawnPoolOrder({
        restaurant: 'Mehfil',
        food_item: 'Biryani',
        location: 'Hostel Gate 2',
        target_time: null,
      }),
    );
  };

  const handleReset = (): void => {
    const sent = simulationSocket.sendReset();
    setActionStatus(sent ? 'WS RESET frame sent' : 'WS RESET skipped (socket not open)');
  };

  return (
    <div
      role="dialog"
      aria-label="Developer Tools"
      className="fixed inset-0 z-50 flex justify-end bg-neutral-900/25"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-neutral-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4">
          <h2 className="text-sm font-semibold text-neutral-900">Developer Diagnostics</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Developer Tools"
            className="rounded-md p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
              <dt className="font-medium text-neutral-500">WS Status</dt>
              <dd className="mt-1 font-mono text-neutral-900">{connectionStatus}</dd>
            </div>
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
              <dt className="font-medium text-neutral-500">Stale Stream</dt>
              <dd className="mt-1 font-mono text-neutral-900">{isStale ? 'yes' : 'no'}</dd>
            </div>
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
              <dt className="font-medium text-neutral-500">Last Snapshot</dt>
              <dd className="mt-1 font-mono text-neutral-900">
                {lastSnapshotAt ? new Date(lastSnapshotAt).toLocaleTimeString() : '—'}
              </dd>
            </div>
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
              <dt className="font-medium text-neutral-500">API Base</dt>
              <dd
                className="mt-1 font-mono text-neutral-900 truncate"
                title={env.VITE_API_BASE_URL}
              >
                {env.VITE_API_BASE_URL}
              </dd>
            </div>
            <div className="col-span-2 rounded-lg border border-neutral-200 bg-neutral-50 p-3">
              <dt className="font-medium text-neutral-500">WebSocket URL</dt>
              <dd className="mt-1 font-mono text-neutral-900 break-all">{env.VITE_WS_URL}</dd>
            </div>
          </dl>

          {lastError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 font-mono text-xs text-red-700">
              {lastError}
            </div>
          )}

          <div className="space-y-3 border-t border-neutral-200 pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              API &amp; Stream Verification Controls
            </h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={pendingAction}
                onClick={handleCreateImmediateOrder}
                className="rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 hover:bg-neutral-50 disabled:opacity-50"
              >
                Create Immediate Order
              </button>
              <button
                type="button"
                disabled={pendingAction}
                onClick={handleCreateScheduledOrder}
                className="rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 hover:bg-neutral-50 disabled:opacity-50"
              >
                Create Scheduled Order
              </button>
              <button
                type="button"
                disabled={pendingAction}
                onClick={handleInjectTraffic}
                className="rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 hover:bg-neutral-50 disabled:opacity-50"
              >
                Inject Traffic (3.0x)
              </button>
              <button
                type="button"
                disabled={pendingAction}
                onClick={handleInjectKitchenDelay}
                className="rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 hover:bg-neutral-50 disabled:opacity-50"
              >
                Inject Kitchen Delay (+5m)
              </button>
              <button
                type="button"
                disabled={pendingAction}
                onClick={handleSpawnPoolOrder}
                className="rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 hover:bg-neutral-50 disabled:opacity-50"
              >
                Spawn Pool Order
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-md border border-orange-300 bg-orange-50 px-3 py-1.5 text-xs font-medium text-orange-900 hover:bg-orange-100"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
                WS RESET
              </button>
            </div>
            <p className="rounded-lg border border-neutral-200 bg-neutral-50 p-2.5 font-mono text-xs text-neutral-700 break-all">
              {actionStatus}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
