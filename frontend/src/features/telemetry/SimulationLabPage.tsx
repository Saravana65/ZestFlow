import type { ConnectionStatus } from '../../store/simulationStore';
import type { SimulationSnapshot } from '../../types/simulation';
import { ChaosLabPanel } from '../chaos/ChaosLabPanel';
import { MapViewportPanel } from '../map/MapViewportPanel';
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
  return (
    <div className="space-y-4">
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
    </div>
  );
}
