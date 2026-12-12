import { useState } from 'react';
import { AlertCircle, Clock, Route, Wrench } from 'lucide-react';
import { DevToolsDrawer } from '../components/DevToolsDrawer';
import { ChaosLabPanel } from '../features/chaos/ChaosLabPanel';
import { MapViewportPanel } from '../features/map/MapViewportPanel';
import { OrderManagementPanel } from '../features/orders/OrderManagementPanel';
import { OverviewMetrics } from '../features/telemetry/OverviewMetrics';
import { RoutingIntelligencePanel } from '../features/telemetry/RoutingIntelligencePanel';
import { useSimulationConnection } from '../hooks/useSimulationConnection';
import { useSimulationStore } from '../store/simulationStore';
import { formatSimClock } from '../utils/formatters';

export function App() {
  useSimulationConnection();

  const connectionStatus = useSimulationStore((state) => state.connectionStatus);
  const snapshot = useSimulationStore((state) => state.snapshot);
  const isStale = useSimulationStore((state) => state.isStale);
  const lastError = useSimulationStore((state) => state.lastError);

  const [devDrawerOpen, setDevDrawerOpen] = useState(false);

  const isLiveDataInterrupted =
    isStale ||
    connectionStatus === 'error' ||
    (connectionStatus === 'disconnected' && (snapshot !== null || lastError !== null));

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900 flex flex-col">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FC8019] text-white">
              <Route className="h-4 w-4" aria-hidden="true" />
            </div>
            <h1 className="text-lg font-bold tracking-tight text-neutral-900">ZestFlow</h1>
          </div>

          <div className="flex items-center gap-2">
            <div
              aria-label="Simulation clock"
              className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-medium text-neutral-800"
            >
              <Clock className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
              <span className="font-mono tabular-nums">{formatSimClock(snapshot?.sim_time)}</span>
            </div>

            {import.meta.env.DEV && (
              <button
                type="button"
                onClick={() => {
                  setDevDrawerOpen(true);
                }}
                aria-label="Open Developer Tools"
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900"
              >
                <Wrench className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
                <span>Dev</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-4 sm:px-6 space-y-4">
        {isLiveDataInterrupted && (
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-lg border border-orange-200 bg-orange-50 px-4 py-2 text-xs text-orange-900"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-[#FC8019]" aria-hidden="true" />
            <span>Live updates are temporarily interrupted. Reconnecting automatically.</span>
          </div>
        )}

        <OverviewMetrics snapshot={snapshot} />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(250px,23fr)_minmax(0,52fr)_minmax(270px,25fr)] items-start">
          <OrderManagementPanel snapshot={snapshot} />

          <div className="flex flex-col gap-4 min-w-0">
            <MapViewportPanel
              snapshot={snapshot}
              connectionStatus={connectionStatus}
              isLiveDataInterrupted={isLiveDataInterrupted}
            />
            <ChaosLabPanel snapshot={snapshot} />
          </div>

          <RoutingIntelligencePanel snapshot={snapshot} />
        </div>
      </main>

      {import.meta.env.DEV && (
        <DevToolsDrawer
          open={devDrawerOpen}
          onClose={() => {
            setDevDrawerOpen(false);
          }}
        />
      )}
    </div>
  );
}
