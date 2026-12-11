import { useState } from 'react';
import { Activity, AlertTriangle, Radio, RotateCcw, Route } from 'lucide-react';
import { useSimulationConnection } from '../hooks/useSimulationConnection';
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

export function App() {
  useSimulationConnection();

  const connectionStatus = useSimulationStore((state) => state.connectionStatus);
  const snapshot = useSimulationStore((state) => state.snapshot);
  const lastSnapshotAt = useSimulationStore((state) => state.lastSnapshotAt);
  const isStale = useSimulationStore((state) => state.isStale);
  const lastError = useSimulationStore((state) => state.lastError);

  const [actionStatus, setActionStatus] = useState<string>('No REST actions executed yet');
  const [pendingAction, setPendingAction] = useState<boolean>(false);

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
    <main className="min-h-screen bg-slate-950 text-slate-100 p-6 flex items-center justify-center">
      <section className="w-full max-w-3xl rounded-xl border border-slate-800 bg-slate-900/80 p-6 space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
              <Route className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-white">ZestFlow</h1>
              <p className="text-sm text-slate-400">Phase 2 Communication Verification Shell</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-medium text-slate-200">
              <Radio className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              <span>WS: {connectionStatus}</span>
            </span>
            {isStale && (
              <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-300">
                Stale stream
              </span>
            )}
          </div>
        </header>

        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-sm">
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
            <dt className="text-xs uppercase tracking-wider text-slate-400">Simulation Time</dt>
            <dd className="mt-1 font-mono text-xs text-slate-200">
              {snapshot ? snapshot.sim_time : '—'}
            </dd>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
            <dt className="text-xs uppercase tracking-wider text-slate-400">Active Algorithm</dt>
            <dd className="mt-1 font-mono text-xs text-slate-200">
              {snapshot ? snapshot.active_algorithm : '—'}
            </dd>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
            <dt className="text-xs uppercase tracking-wider text-slate-400">
              Last Snapshot Arrival
            </dt>
            <dd className="mt-1 font-mono text-xs text-slate-200">
              {lastSnapshotAt ? new Date(lastSnapshotAt).toLocaleTimeString() : '—'}
            </dd>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
            <dt className="text-xs uppercase tracking-wider text-slate-400">Riders</dt>
            <dd className="mt-1 font-mono text-sm text-slate-200">
              {snapshot ? String(snapshot.riders.length) : '0'}
            </dd>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
            <dt className="text-xs uppercase tracking-wider text-slate-400">Orders</dt>
            <dd className="mt-1 font-mono text-sm text-slate-200">
              {snapshot ? String(snapshot.orders.length) : '0'}
            </dd>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
            <dt className="text-xs uppercase tracking-wider text-slate-400">API / WS Target</dt>
            <dd className="mt-1 font-mono text-xs text-slate-300 truncate" title={env.VITE_WS_URL}>
              {env.VITE_API_BASE_URL}
            </dd>
          </div>
        </dl>

        {lastError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
            <span>{lastError}</span>
          </div>
        )}

        <div className="rounded-lg border border-dashed border-slate-700 bg-slate-950/50 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
              Temporary Development Verification Controls
            </h2>
            <span className="inline-flex items-center gap-1 text-xs text-slate-400">
              <Activity className="h-3.5 w-3.5" aria-hidden="true" />
              Dev-only harness
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pendingAction}
              onClick={handleCreateImmediateOrder}
              className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-700 disabled:opacity-50"
            >
              Create Immediate Order
            </button>
            <button
              type="button"
              disabled={pendingAction}
              onClick={handleCreateScheduledOrder}
              className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-700 disabled:opacity-50"
            >
              Create Scheduled Order
            </button>
            <button
              type="button"
              disabled={pendingAction}
              onClick={handleInjectTraffic}
              className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-700 disabled:opacity-50"
            >
              Inject Traffic (3.0x)
            </button>
            <button
              type="button"
              disabled={pendingAction}
              onClick={handleInjectKitchenDelay}
              className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-700 disabled:opacity-50"
            >
              Inject Kitchen Delay (+5m)
            </button>
            <button
              type="button"
              disabled={pendingAction}
              onClick={handleSpawnPoolOrder}
              className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-700 disabled:opacity-50"
            >
              Spawn Pool Order
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/25"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              WS RESET
            </button>
          </div>

          <p className="font-mono text-xs text-slate-300 break-all">{actionStatus}</p>
        </div>
      </section>
    </main>
  );
}
