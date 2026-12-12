import { AlertCircle, Loader2, MapPin } from 'lucide-react';
import type { ConnectionStatus } from '../../store/simulationStore';
import type { SimulationSnapshot } from '../../types/simulation';

interface MapViewportPanelProps {
  snapshot: SimulationSnapshot | null;
  connectionStatus: ConnectionStatus;
  isLiveDataInterrupted: boolean;
}

export function MapViewportPanel({
  snapshot,
  connectionStatus,
  isLiveDataInterrupted,
}: MapViewportPanelProps) {
  const activeRoutes = snapshot
    ? snapshot.riders.filter((rider) => rider.route_coords.length >= 2).length
    : 0;

  return (
    <section
      aria-label="Live delivery map"
      className="flex flex-col rounded-xl border border-neutral-200 bg-white overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 px-4 py-3">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-[#FC8019]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-neutral-900">Live Delivery Map</h2>
        </div>

        <div className="flex items-center gap-3 text-[11px] text-neutral-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
            1.0x Clear
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
            1.5x–2.5x Moderate
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-red-500" aria-hidden="true" />
            &ge;3.0x Heavy
          </span>
        </div>
      </div>

      <div className="relative flex min-h-[380px] lg:min-h-[440px] flex-1 items-center justify-center bg-neutral-100/70 p-6">
        {snapshot === null && connectionStatus === 'connecting' && (
          <div className="flex flex-col items-center gap-2 text-center text-neutral-600">
            <Loader2 className="h-6 w-6 animate-spin text-[#FC8019]" aria-hidden="true" />
            <p className="text-sm font-medium text-neutral-800">Loading simulation viewport...</p>
          </div>
        )}

        {snapshot === null && connectionStatus !== 'connecting' && isLiveDataInterrupted && (
          <div className="flex flex-col items-center gap-2 text-center text-neutral-600">
            <AlertCircle className="h-6 w-6 text-[#FC8019]" aria-hidden="true" />
            <p className="text-sm font-medium text-neutral-800">
              Live map data is currently unavailable
            </p>
            <p className="text-xs text-neutral-500">Waiting for simulation stream to resume.</p>
          </div>
        )}

        {snapshot !== null && (
          <div className="max-w-md rounded-xl border border-neutral-200 bg-white px-5 py-4 text-center shadow-xs">
            <p className="text-sm font-semibold text-neutral-900">
              Leaflet Map Viewport Reserved (Phase 4)
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              Receiving {String(snapshot.riders.length)} riders and {String(activeRoutes)} active{' '}
              {activeRoutes === 1 ? 'route' : 'routes'} from live stream.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
