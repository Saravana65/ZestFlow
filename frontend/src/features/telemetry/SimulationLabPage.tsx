import { useState } from 'react';
import type { ConnectionStatus } from '../../store/simulationStore';
import type { SimulationSnapshot } from '../../types/simulation';
import { ChaosLabPanel } from '../chaos/ChaosLabPanel';
import { DeliveryMap, type SelectedSegmentInfo } from '../map/DeliveryMap';
import { OrderManagementPanel } from '../orders/OrderManagementPanel';
import { OverviewMetrics } from './OverviewMetrics';
import { PoolingComparisonPanel } from './PoolingComparisonPanel';
import { PoolingIntelligencePanel } from './PoolingIntelligencePanel';
import { RoutingIntelligencePanel } from './RoutingIntelligencePanel';
import { ScheduledIntelligencePanel } from './ScheduledIntelligencePanel';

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
          />
          <PoolingComparisonPanel snapshot={snapshot} />
        </div>

        <div className="flex flex-col gap-4 min-w-0">
          <RoutingIntelligencePanel
            snapshot={snapshot}
            selectedRiderId={resolvedRiderId}
            onSelectRider={(id) => {
              setSelectedRiderId(id);
              setSelectedSegmentIndex(0);
            }}
          />
          <PoolingIntelligencePanel snapshot={snapshot} selectedRiderId={resolvedRiderId} />
          <ScheduledIntelligencePanel snapshot={snapshot} />
        </div>
      </div>
    </div>
  );
}
