import { useCallback, useState } from 'react';
import { GitCompareArrows } from 'lucide-react';
import { mergeBoundedEvents, type SnapshotEvent } from '../../hooks/useSnapshotEvents';
import type { ConnectionStatus } from '../../store/simulationStore';
import type { SimulationSnapshot } from '../../types/simulation';
import { formatSimClock } from '../../utils/formatters';
import { ChaosLabPanel } from '../chaos/ChaosLabPanel';
import {
  appendBoundedMetricsSample,
  computeDisruptionComparison,
  type DisruptionBaseline,
  type MetricsSample,
} from '../chaos/disruptionAnalytics';
import { EnvironmentWeatherCard } from '../chaos/EnvironmentWeatherCard';
import { LiveImpactCharts } from '../chaos/LiveImpactCharts';
import { DeliveryMap, type SelectedSegmentInfo } from '../map/DeliveryMap';
import { OrderManagementPanel } from '../orders/OrderManagementPanel';
import { OverviewMetrics } from './OverviewMetrics';
import { RoutingIntelligencePanel } from './RoutingIntelligencePanel';

interface SimulationLabPageProps {
  snapshot: SimulationSnapshot | null;
  connectionStatus: ConnectionStatus;
  isLiveDataInterrupted: boolean;
}

export function SimulationLabPage({
  snapshot,
  connectionStatus,
  isLiveDataInterrupted,
}: SimulationLabPageProps) {
  const [selectedRiderId, setSelectedRiderId] = useState('');
  const [selectedSegmentIndex, setSelectedSegmentIndex] = useState(0);
  const [baseline, setBaseline] = useState<DisruptionBaseline | null>(null);
  const [requestEvents, setRequestEvents] = useState<SnapshotEvent[]>([]);

  const [historyState, setHistoryState] = useState<{
    prevOrdersCount: number;
    samples: MetricsSample[];
  }>({
    prevOrdersCount: snapshot?.orders.length ?? 0,
    samples: snapshot ? appendBoundedMetricsSample([], snapshot) : [],
  });

  if (snapshot) {
    const lastSample = historyState.samples[historyState.samples.length - 1];
    const isReset = historyState.prevOrdersCount > 0 && snapshot.orders.length === 0;
    if (isReset) {
      setHistoryState({
        prevOrdersCount: 0,
        samples: appendBoundedMetricsSample([], snapshot),
      });
      if (baseline !== null) {
        setBaseline(null);
      }
      if (requestEvents.length > 0) {
        setRequestEvents([]);
      }
    } else if (!lastSample || lastSample.simTime !== snapshot.sim_time) {
      setHistoryState({
        prevOrdersCount: snapshot.orders.length,
        samples: appendBoundedMetricsSample(historyState.samples, snapshot),
      });
    }
  }

  const handleRequestEvent = useCallback((evt: SnapshotEvent) => {
    setRequestEvents((prev) => mergeBoundedEvents(prev, [evt]));
  }, []);

  const handleSimulationReset = useCallback(() => {
    setBaseline(null);
    setRequestEvents([]);
    setSelectedRiderId('');
    setSelectedSegmentIndex(0);
    setHistoryState({ prevOrdersCount: 0, samples: [] });
  }, []);

  const resolvedRiderId =
    snapshot?.riders.find((r) => r.rider_id === selectedRiderId)?.rider_id ??
    snapshot?.riders[0]?.rider_id ??
    '';

  const resolvedRider = snapshot?.riders.find((r) => r.rider_id === resolvedRiderId);
  const selectedSegment: SelectedSegmentInfo | null =
    resolvedRider && resolvedRider.state !== 'IDLE'
      ? {
          riderId: resolvedRider.rider_id,
          routeVersion: resolvedRider.route_version,
          segmentIndex: Math.min(
            selectedSegmentIndex,
            Math.max(0, resolvedRider.segment_traffic_multipliers.length - 1),
          ),
        }
      : null;

  const comparisonRows =
    baseline && snapshot ? computeDisruptionComparison(baseline, snapshot) : [];

  return (
    <div className="space-y-4">
      <OverviewMetrics snapshot={snapshot} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(250px,23fr)_minmax(0,52fr)_minmax(270px,25fr)] items-start">
        <OrderManagementPanel snapshot={snapshot} />

        <div className="flex flex-col gap-4 min-w-0">
          <DeliveryMap
            riders={snapshot?.riders ?? []}
            orders={snapshot?.orders ?? []}
            isStale={isLiveDataInterrupted}
            loading={snapshot === null && connectionStatus === 'connecting'}
            unavailable={
              snapshot === null && connectionStatus !== 'connecting' && isLiveDataInterrupted
            }
            {...(resolvedRiderId ? { selectedRiderId: resolvedRiderId } : {})}
            selectedSegment={selectedSegment}
            onSelectRider={(id) => {
              setSelectedRiderId(id);
              setSelectedSegmentIndex(0);
            }}
            onSelectSegment={(seg) => {
              setSelectedRiderId(seg.riderId);
              setSelectedSegmentIndex(seg.segmentIndex);
            }}
          />

          <ChaosLabPanel
            snapshot={snapshot}
            selectedRiderId={resolvedRiderId}
            selectedSegmentIndex={selectedSegmentIndex}
            onSelectRider={(id) => {
              setSelectedRiderId(id);
              setSelectedSegmentIndex(0);
            }}
            onSelectSegmentIndex={(idx) => {
              setSelectedSegmentIndex(idx);
            }}
            onBeforeDisruption={setBaseline}
            onRequestEvent={handleRequestEvent}
            onSimulationReset={handleSimulationReset}
          />

          {baseline && snapshot && (
            <section
              aria-label="Before and After Impact"
              className="rounded-xl border border-[#E5E5E5] bg-white p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F5F5F5] pb-2.5">
                <div className="flex items-center gap-2">
                  <GitCompareArrows className="h-4 w-4 text-[#FC8019]" aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-[#171717]">
                    Disruption Impact: {baseline.eventLabel}
                  </h2>
                </div>
                <span className="font-mono text-[11px] text-neutral-500">
                  {formatSimClock(baseline.capturedAtSimTime)} → {formatSimClock(snapshot.sim_time)}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {comparisonRows.map((row) => (
                  <div
                    key={row.label}
                    className="rounded-lg border border-[#E5E5E5] bg-[#F5F5F5]/60 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between text-[11px] text-neutral-500">
                      <span>{row.label}</span>
                      <span className="uppercase text-[9px] font-semibold text-neutral-400">
                        {row.source}
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono text-xs font-semibold text-[#171717]">
                      {row.before} → {row.after}
                    </div>
                  </div>
                ))}
              </div>

              <p className="text-[11px] text-neutral-500">
                Observed differences reflect authoritative snapshots and may include concurrent
                simulation ticks alongside the injected event.
              </p>
            </section>
          )}

          <LiveImpactCharts samples={historyState.samples} />
          <EnvironmentWeatherCard />
        </div>

        <RoutingIntelligencePanel
          snapshot={snapshot}
          selectedRiderId={resolvedRiderId}
          onSelectRider={(id) => {
            setSelectedRiderId(id);
            setSelectedSegmentIndex(0);
          }}
          extraEvents={requestEvents}
        />
      </div>
    </div>
  );
}
