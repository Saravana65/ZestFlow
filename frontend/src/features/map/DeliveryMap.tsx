import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { AlertCircle, Crosshair, Loader2, Maximize2, Minimize2, Navigation } from 'lucide-react';
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import type { Coordinate, OrderSnapshot, RiderSnapshot } from '../../types/simulation';
import { formatMinutes, formatRiderStateLabel } from '../../utils/formatters';
import { createDestinationIcon, createRestaurantIcon, createRiderScooterIcon } from './mapIcons';
import {
  buildRouteSegments,
  collectRelevantCoordinates,
  deduplicateLocationMarkers,
  DEFAULT_CAMPUS_CENTER,
} from './mapUtils';
import { useAnimatedRiders } from './useAnimatedRiders';

export interface SelectedSegmentInfo {
  riderId: string;
  routeVersion: number;
  segmentIndex: number;
}

interface DeliveryMapProps {
  riders: RiderSnapshot[];
  orders: OrderSnapshot[];
  isStale: boolean;
  loading?: boolean;
  unavailable?: boolean;
  selectedRiderId?: string;
  selectedSegment?: SelectedSegmentInfo | null;
  onSelectRider?: (riderId: string) => void;
  onSelectSegment?: (segment: SelectedSegmentInfo) => void;
  heightClassName?: string;
  title?: string;
  infoBanner?: string;
}

interface CameraControllerProps {
  relevantCoords: Coordinate[];
  followRiderCoords: Coordinate | null;
  followEnabled: boolean;
  recenterSignal: number;
  onDisableFollow: () => void;
  fullscreenActive: boolean;
}

function CameraController({
  relevantCoords,
  followRiderCoords,
  followEnabled,
  recenterSignal,
  onDisableFollow,
  fullscreenActive,
}: CameraControllerProps) {
  const map = useMap();
  const hasFittedInitiallyRef = useRef(false);

  useMapEvents({
    dragstart: () => {
      if (followEnabled) {
        onDisableFollow();
      }
    },
    zoomstart: () => {
      if (followEnabled) {
        onDisableFollow();
      }
    },
  });

  useEffect(() => {
    map.invalidateSize();
    const container = map.getContainer();
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(container);
    return () => {
      observer.disconnect();
    };
  }, [map, fullscreenActive]);

  useEffect(() => {
    if (hasFittedInitiallyRef.current || relevantCoords.length === 0) {
      return;
    }
    hasFittedInitiallyRef.current = true;
    if (relevantCoords.length === 1 && relevantCoords[0]) {
      map.setView(relevantCoords[0], 16);
      return;
    }
    const bounds = L.latLngBounds(relevantCoords.map(([lat, lon]) => [lat, lon]));
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 17 });
  }, [map, relevantCoords]);

  useEffect(() => {
    if (recenterSignal === 0 || relevantCoords.length === 0) {
      return;
    }
    if (relevantCoords.length === 1 && relevantCoords[0]) {
      map.setView(relevantCoords[0], 16, { animate: true });
      return;
    }
    const bounds = L.latLngBounds(relevantCoords.map(([lat, lon]) => [lat, lon]));
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 17, animate: true });
  }, [map, recenterSignal, relevantCoords]);

  useEffect(() => {
    if (followEnabled && followRiderCoords) {
      map.panTo(followRiderCoords, { animate: true });
    }
  }, [map, followEnabled, followRiderCoords]);

  return null;
}

export function DeliveryMap({
  riders,
  orders,
  isStale,
  loading = false,
  unavailable = false,
  selectedRiderId,
  selectedSegment = null,
  onSelectRider,
  onSelectSegment,
  heightClassName = 'h-[420px] lg:h-[460px]',
  title = 'Live Delivery Map',
  infoBanner,
}: DeliveryMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [tileStatus, setTileStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [tileRetryKey, setTileRetryKey] = useState(0);
  const [followEnabled, setFollowEnabled] = useState(false);
  const [recenterSignal, setRecenterSignal] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const animatedPositions = useAnimatedRiders(riders, isStale);

  const restaurantIcon = useMemo(() => createRestaurantIcon(), []);
  const destinationIcon = useMemo(() => createDestinationIcon(), []);

  const routeSegments = useMemo(
    () => riders.flatMap((rider) => buildRouteSegments(rider)),
    [riders],
  );

  const { restaurants, destinations } = useMemo(() => deduplicateLocationMarkers(orders), [orders]);

  const relevantCoords = useMemo(
    () => collectRelevantCoordinates(riders, orders),
    [riders, orders],
  );

  const followRiderCoords = useMemo(() => {
    if (!selectedRiderId) {
      return null;
    }
    const anim = animatedPositions[selectedRiderId];
    if (anim) {
      return anim.coords;
    }
    const raw = riders.find((r) => r.rider_id === selectedRiderId);
    return raw ? ([raw.lat, raw.lon] as Coordinate) : null;
  }, [selectedRiderId, animatedPositions, riders]);

  useEffect(() => {
    const onFullscreenChange = (): void => {
      setIsFullscreen(document.fullscreenElement === containerRef.current);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, []);

  const handleToggleFullscreen = (): void => {
    const el = containerRef.current;
    if (!el) {
      return;
    }
    if (document.fullscreenElement === el) {
      void document.exitFullscreen().catch(() => {
        setIsFullscreen(false);
      });
    } else if (typeof el.requestFullscreen === 'function') {
      void el.requestFullscreen().catch(() => {
        setIsFullscreen((prev) => !prev);
      });
    } else {
      setIsFullscreen((prev) => !prev);
    }
  };

  return (
    <section
      ref={containerRef}
      aria-label={title}
      className={`flex flex-col rounded-xl border border-[#E5E5E5] bg-white overflow-hidden ${
        isFullscreen ? 'fixed inset-0 z-50 rounded-none' : ''
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E5E5] px-4 py-2.5 bg-white">
        <div className="flex items-center gap-3">
          <h2 className="text-sm font-semibold text-[#171717]">{title}</h2>
          <div className="hidden sm:flex items-center gap-3 text-[11px] text-neutral-600">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#16A34A]" aria-hidden="true" />
              &lt;1.5x Normal
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#F59E0B]" aria-hidden="true" />
              1.5x–2.9x Moderate
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#DC2626]" aria-hidden="true" />
              &ge;3.0x Heavy
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setRecenterSignal((s) => s + 1);
            }}
            aria-label="Fit map to route"
            className="inline-flex items-center gap-1 rounded-md border border-[#E5E5E5] bg-white px-2.5 py-1 text-xs font-medium text-[#171717] hover:bg-[#F5F5F5]"
          >
            <Crosshair className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
            <span className="hidden md:inline">Fit Route</span>
          </button>

          {selectedRiderId && (
            <button
              type="button"
              onClick={() => {
                setFollowEnabled((f) => !f);
              }}
              aria-pressed={followEnabled}
              aria-label="Follow selected rider"
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium ${
                followEnabled
                  ? 'border-[#FC8019] bg-[#FFF3E8] text-[#FC8019]'
                  : 'border-[#E5E5E5] bg-white text-[#171717] hover:bg-[#F5F5F5]'
              }`}
            >
              <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Follow</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen map' : 'Enter fullscreen map'}
            className="inline-flex items-center justify-center rounded-md border border-[#E5E5E5] bg-white p-1.5 text-[#171717] hover:bg-[#F5F5F5]"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <div className={`relative w-full ${isFullscreen ? 'flex-1' : heightClassName}`}>
        {loading && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-neutral-100/80">
            <div className="flex flex-col items-center gap-2 text-xs text-neutral-700">
              <Loader2 className="h-5 w-5 animate-spin text-[#FC8019]" aria-hidden="true" />
              <span>Connecting to live delivery stream...</span>
            </div>
          </div>
        )}

        {unavailable && !loading && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-neutral-100/85">
            <div className="flex flex-col items-center gap-1.5 text-center text-xs text-neutral-700">
              <AlertCircle className="h-5 w-5 text-[#FC8019]" aria-hidden="true" />
              <span className="font-semibold">Live map data is currently unavailable</span>
            </div>
          </div>
        )}

        {tileStatus === 'loading' && !loading && !unavailable && (
          <div
            role="status"
            className="absolute top-3 left-14 z-[400] rounded-md border border-[#E5E5E5] bg-white/95 px-2.5 py-1 text-[11px] text-neutral-600 shadow-xs"
          >
            Loading map tiles...
          </div>
        )}

        {infoBanner && !loading && !unavailable && (
          <div
            role="status"
            className="absolute bottom-3 right-3 z-[400] rounded-md border border-orange-200 bg-[#FFF3E8]/95 px-3 py-1.5 text-[11px] font-medium text-orange-950 shadow-xs"
          >
            {infoBanner}
          </div>
        )}

        {tileStatus === 'error' && (
          <div
            role="alert"
            className="absolute bottom-3 left-3 z-[400] flex items-center gap-2 rounded-md border border-orange-200 bg-white/95 px-3 py-1.5 text-[11px] text-orange-900 shadow-xs"
          >
            <span>OpenStreetMap tiles unavailable.</span>
            <button
              type="button"
              onClick={() => {
                setTileStatus('loading');
                setTileRetryKey((k) => k + 1);
              }}
              className="rounded bg-[#FC8019] px-2 py-0.5 font-semibold text-white hover:bg-[#e57112]"
            >
              Retry Map
            </button>
          </div>
        )}

        <MapContainer
          center={DEFAULT_CAMPUS_CENTER}
          zoom={15}
          className="h-full w-full z-10"
          scrollWheelZoom
        >
          <TileLayer
            key={tileRetryKey}
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            eventHandlers={{
              loading: () => {
                setTileStatus('loading');
              },
              load: () => {
                setTileStatus('loaded');
              },
              tileerror: () => {
                setTileStatus('error');
              },
            }}
          />

          <CameraController
            relevantCoords={relevantCoords}
            followRiderCoords={followRiderCoords}
            followEnabled={followEnabled}
            recenterSignal={recenterSignal}
            onDisableFollow={() => {
              setFollowEnabled(false);
            }}
            fullscreenActive={isFullscreen}
          />

          {routeSegments.map((seg) => {
            const isRiderSelected = seg.riderId === selectedRiderId;
            const isSegSelected =
              selectedSegment !== null &&
              selectedSegment.riderId === seg.riderId &&
              selectedSegment.routeVersion === seg.routeVersion &&
              selectedSegment.segmentIndex === seg.segmentIndex;

            return (
              <Polyline
                key={seg.key}
                positions={seg.positions}
                pathOptions={{
                  color: seg.classification.color,
                  weight: isSegSelected ? 8 : isRiderSelected ? 6 : 4,
                  opacity: isRiderSelected || isSegSelected ? 0.95 : 0.65,
                }}
                eventHandlers={
                  onSelectSegment
                    ? {
                        click: () => {
                          onSelectSegment({
                            riderId: seg.riderId,
                            routeVersion: seg.routeVersion,
                            segmentIndex: seg.segmentIndex,
                          });
                        },
                      }
                    : {}
                }
              >
                <Popup>
                  <div className="text-xs space-y-0.5">
                    <p className="font-semibold">
                      {seg.riderId} · Segment {String(seg.segmentIndex)} (v
                      {String(seg.routeVersion)})
                    </p>
                    <p>
                      {seg.classification.label} ({seg.multiplier.toFixed(1)}x)
                    </p>
                  </div>
                </Popup>
              </Polyline>
            );
          })}

          {restaurants.map((pin) => (
            <Marker key={pin.key} position={pin.coords} icon={restaurantIcon}>
              <Popup>
                <div className="text-xs space-y-0.5">
                  <p className="font-semibold">{pin.label}</p>
                  <p className="text-neutral-600">Pickup: {pin.orderIds.join(', ')}</p>
                </div>
              </Popup>
            </Marker>
          ))}

          {destinations.map((pin) => (
            <Marker key={pin.key} position={pin.coords} icon={destinationIcon}>
              <Popup>
                <div className="text-xs space-y-0.5">
                  <p className="font-semibold">{pin.label}</p>
                  <p className="text-neutral-600">Drop-off: {pin.orderIds.join(', ')}</p>
                </div>
              </Popup>
            </Marker>
          ))}

          {riders.map((rider) => {
            const anim = animatedPositions[rider.rider_id];
            const pos: Coordinate = anim ? anim.coords : [rider.lat, rider.lon];
            const bearing = anim ? anim.bearing : rider.bearing;
            const isSelected = rider.rider_id === selectedRiderId;

            return (
              <Marker
                key={rider.rider_id}
                position={pos}
                icon={createRiderScooterIcon(
                  rider.rider_id,
                  bearing,
                  isSelected,
                  rider.pooled_order_ids.length,
                )}
                eventHandlers={
                  onSelectRider
                    ? {
                        click: () => {
                          onSelectRider(rider.rider_id);
                        },
                      }
                    : {}
                }
              >
                <Popup>
                  <div className="text-xs space-y-1">
                    <p className="font-semibold">{rider.rider_id}</p>
                    <p>State: {formatRiderStateLabel(rider.state)}</p>
                    <p>Speed: {rider.speed_kmh.toFixed(1)} km/h</p>
                    <p>Live ETA: {formatMinutes(rider.live_eta_mins)}</p>
                    <p className="font-mono text-[10px] text-neutral-500">
                      [{pos[0].toFixed(5)}, {pos[1].toFixed(5)}]
                    </p>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>
    </section>
  );
}
