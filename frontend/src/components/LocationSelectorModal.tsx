import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Bookmark,
  Check,
  Compass,
  Loader2,
  MapPin,
  Navigation,
  Search,
  X,
} from 'lucide-react';
import {
  addCustomerAddress,
  fetchCustomerAddresses,
  type CustomerAddress,
} from '../services/commerceApi';
import { useCustomerAuthStore } from '../store/customerAuthStore';
import { useLocationStore, type ActiveDeliveryAddress } from '../store/locationStore';

interface LandmarkResult {
  id: string;
  label: string;
  display_address: string;
  lat: number;
  lon: number;
  source: 'search' | 'campus';
}

const LOCAL_LANDMARKS: LandmarkResult[] = [
  {
    id: 'LM_KEESARA',
    label: 'Keesara Cross Road',
    display_address: 'Keesara Mandal, Medchal-Malkajgiri, Telangana',
    lat: 17.5236,
    lon: 78.6345,
    source: 'search',
  },
  {
    id: 'LM_ECIL',
    label: 'ECIL X Roads',
    display_address: 'ECIL, Kapra, Hyderabad, Telangana',
    lat: 17.4728,
    lon: 78.5724,
    source: 'search',
  },
  {
    id: 'LM_NAGARAM',
    label: 'Nagaram Main Road',
    display_address: 'Nagaram, Medchal-Malkajgiri, Telangana',
    lat: 17.4931,
    lon: 78.6042,
    source: 'search',
  },
  {
    id: 'LM_GHATKESAR',
    label: 'Ghatkesar Bus Stand',
    display_address: 'Ghatkesar, Medchal-Malkajgiri, Telangana',
    lat: 17.4508,
    lon: 78.6815,
    source: 'search',
  },
  {
    id: 'LM_UPPAL',
    label: 'Uppal Ring Road',
    display_address: 'Uppal, Hyderabad, Telangana (Distance test: ~19 km)',
    lat: 17.4058,
    lon: 78.5591,
    source: 'search',
  },
];

export function LocationSelectorModal() {
  const selectorOpen = useLocationStore((s) => s.selectorOpen);
  const setSelectorOpen = useLocationStore((s) => s.setSelectorOpen);
  const locations = useLocationStore((s) => s.locations);
  const activeAddress = useLocationStore((s) => s.activeAddress);
  const setActiveAddress = useLocationStore((s) => s.setActiveAddress);
  const selectCampusLocation = useLocationStore((s) => s.selectCampusLocation);
  const { token } = useCustomerAuthStore();

  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<LandmarkResult[]>([]);
  const [savedAddresses, setSavedAddresses] = useState<CustomerAddress[]>([]);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const [pinLat, setPinLat] = useState<number>(activeAddress?.lat ?? 17.523);
  const [pinLon, setPinLon] = useState<number>(activeAddress?.lon ?? 78.6338);
  const [customLabel, setCustomLabel] = useState<string>(activeAddress?.label ?? '');
  const [customDisplay, setCustomDisplay] = useState<string>(activeAddress?.display_address ?? '');
  const [saving, setSaving] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);

  useEffect(() => {
    if (!selectorOpen) return;
    setPinLat(activeAddress?.lat ?? 17.523);
    setPinLon(activeAddress?.lon ?? 78.6338);
    setCustomLabel(activeAddress?.label ?? '');
    setCustomDisplay(activeAddress?.display_address ?? '');
    setGpsError(null);

    if (token) {
      void fetchCustomerAddresses(token)
        .then((r) => setSavedAddresses(r.addresses))
        .catch(() => {});
    }
  }, [selectorOpen, token, activeAddress]);

  // Initialize Leaflet interactive pin map when modal opens
  useEffect(() => {
    if (!selectorOpen || !mapContainerRef.current) return;
    const el = mapContainerRef.current;
    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const map = L.map(el, {
      center: [pinLat, pinLon],
      zoom: 14,
      zoomControl: true,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.circleMarker([pinLat, pinLon], {
      radius: 9,
      color: '#FC8019',
      weight: 3,
      fillColor: '#FFFFFF',
      fillOpacity: 1,
    }).addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      const nextLat = Number(e.latlng.lat.toFixed(5));
      const nextLon = Number(e.latlng.lng.toFixed(5));
      marker.setLatLng([nextLat, nextLon]);
      setPinLat(nextLat);
      setPinLon(nextLon);
      if (!customLabel.trim()) {
        setCustomLabel('Pinned Delivery Location');
      }
      setCustomDisplay(`Pinned at ${nextLat.toFixed(4)}, ${nextLon.toFixed(4)}`);
    });

    mapRef.current = map;
    markerRef.current = marker;

    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectorOpen]);

  // Sync pin marker when coordinates change from search or GPS
  useEffect(() => {
    if (markerRef.current && mapRef.current) {
      markerRef.current.setLatLng([pinLat, pinLon]);
      mapRef.current.setView([pinLat, pinLon], mapRef.current.getZoom(), { animate: true });
    }
  }, [pinLat, pinLon]);

  // Address & landmark search (local landmarks + Nominatim fallback)
  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setSearchResults([]);
      setSearching(false);
      return;
    }
    const lower = q.toLowerCase();
    const localHits = [
      ...locations
        .filter(
          (l) =>
            l.gate_name.toLowerCase().includes(lower) ||
            l.display_address.toLowerCase().includes(lower),
        )
        .map((l) => ({
          id: l.location_id,
          label: l.gate_name,
          display_address: l.display_address,
          lat: l.coords[0],
          lon: l.coords[1],
          source: 'campus' as const,
        })),
      ...LOCAL_LANDMARKS.filter(
        (lm) =>
          lm.label.toLowerCase().includes(lower) ||
          lm.display_address.toLowerCase().includes(lower),
      ),
    ];
    setSearchResults(localHits);

    const controller = new AbortController();
    const timer = setTimeout(() => {
      setSearching(true);
      void fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=4&q=${encodeURIComponent(
          `${q}, Telangana, India`,
        )}`,
        { signal: controller.signal, headers: { Accept: 'application/json' } },
      )
        .then((r) => (r.ok ? r.json() : []))
        .then((rows: Array<{ place_id: number; display_name: string; lat: string; lon: string }>) => {
          if (controller.signal.aborted || !Array.isArray(rows)) return;
          const remoteHits: LandmarkResult[] = rows.map((row) => ({
            id: `NOM_${row.place_id}`,
            label: row.display_name.split(',')[0] || q,
            display_address: row.display_name,
            lat: Number(row.lat),
            lon: Number(row.lon),
            source: 'search',
          }));
          setSearchResults([...localHits, ...remoteHits].slice(0, 8));
        })
        .catch(() => {
          // Offline or rate-limited: local landmarks remain available
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, locations]);

  if (!selectorOpen) return null;

  const handleUseCurrentLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsError('Geolocation is not supported by this browser.');
      return;
    }
    setGpsLoading(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lon = Number(pos.coords.longitude.toFixed(5));
        setPinLat(lat);
        setPinLon(lon);
        setCustomLabel('Current Location (GPS)');
        setCustomDisplay(`Detected GPS (${lat.toFixed(4)}, ${lon.toFixed(4)})`);
        setGpsLoading(false);
      },
      (err) => {
        setGpsLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError('Location permission denied. You can search an address or drop a pin on the map.');
        } else {
          setGpsError('Unable to detect current location. Please search or pin on the map.');
        }
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const applyAndClose = async (saveToProfile: boolean) => {
    const label = customLabel.trim() || 'Pinned Delivery Location';
    const display =
      customDisplay.trim() || `${label} (${pinLat.toFixed(4)}, ${pinLon.toFixed(4)})`;

    let addrId = `CUSTOM_${Date.now()}`;
    let source: ActiveDeliveryAddress['source'] = 'map_pin';

    if (saveToProfile && token) {
      setSaving(true);
      try {
        const created = await addCustomerAddress(token, {
          label,
          display_address: display,
          lat: pinLat,
          lon: pinLon,
          is_default: false,
        });
        addrId = created.address_id;
        source = 'saved';
      } catch {
        // Still apply locally if backend save fails
      } finally {
        setSaving(false);
      }
    }

    setActiveAddress({
      id: addrId,
      label,
      display_address: display,
      lat: pinLat,
      lon: pinLon,
      source,
    });
    setSelectorOpen(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Select delivery location"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Select Delivery Location</h2>
            <p className="text-xs text-slate-500">
              Search an address or landmark, detect GPS, pick a campus shortcut, or drop a pin on the map.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close location selector"
            onClick={() => setSelectorOpen(false)}
            className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search + GPS */}
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search landmark, street, area (e.g., Keesara, ECIL, Uppal, Hostel)..."
              className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-9 text-sm focus:border-[#FC8019] focus:outline-none"
            />
            {searching && (
              <Loader2 className="absolute right-3 top-3 h-4 w-4 animate-spin text-[#FC8019]" />
            )}
          </div>
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={gpsLoading}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#FC8019] bg-orange-50 px-4 py-2.5 text-xs font-semibold text-[#B85400] hover:bg-orange-100 disabled:opacity-60"
          >
            {gpsLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Compass className="h-4 w-4" />
            )}
            Use Current Location
          </button>
        </div>

        {gpsError && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {gpsError}
          </p>
        )}

        {/* Search Results */}
        {searchResults.length > 0 && (
          <div className="rounded-2xl border border-slate-200 divide-y divide-slate-100 max-h-44 overflow-y-auto">
            {searchResults.map((hit) => (
              <button
                key={hit.id}
                type="button"
                onClick={() => {
                  setPinLat(hit.lat);
                  setPinLon(hit.lon);
                  setCustomLabel(hit.label);
                  setCustomDisplay(hit.display_address);
                  setActiveAddress({
                    id: hit.id,
                    label: hit.label,
                    display_address: hit.display_address,
                    lat: hit.lat,
                    lon: hit.lon,
                    source: hit.source,
                  });
                  setSelectorOpen(false);
                }}
                className="flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left hover:bg-orange-50/60"
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#FC8019]" />
                <div>
                  <p className="text-xs font-semibold text-slate-900">{hit.label}</p>
                  <p className="text-[11px] text-slate-500 line-clamp-1">{hit.display_address}</p>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Campus Shortcuts */}
        {locations.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Campus Gate Shortcuts
            </p>
            <div className="flex flex-wrap gap-2">
              {locations.map((loc) => {
                const selected = activeAddress?.id === loc.location_id;
                return (
                  <button
                    key={loc.location_id}
                    type="button"
                    onClick={() => {
                      selectCampusLocation(loc);
                      setSelectorOpen(false);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                      selected
                        ? 'border-[#FC8019] bg-[#FC8019] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-[#FC8019]'
                    }`}
                  >
                    <Navigation className="h-3 w-3" />
                    {loc.gate_name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Saved Addresses (when signed in) */}
        {savedAddresses.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Saved Addresses
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              {savedAddresses.map((addr) => (
                <button
                  key={addr.address_id}
                  type="button"
                  onClick={() => {
                    setActiveAddress({
                      id: addr.address_id,
                      label: addr.label,
                      display_address: addr.display_address,
                      lat: addr.lat,
                      lon: addr.lon,
                      campus_zone_id: addr.campus_zone_id,
                      source: 'saved',
                    });
                    setSelectorOpen(false);
                  }}
                  className={`rounded-xl border p-2.5 text-left transition ${
                    activeAddress?.id === addr.address_id
                      ? 'border-[#FC8019] bg-orange-50'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-900">{addr.label}</p>
                  <p className="text-[11px] text-slate-500 line-clamp-1">{addr.display_address}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Interactive Map Pin */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700">Interactive Map Pin (click map to move pin)</span>
            <span className="font-mono text-[11px] text-slate-500">
              {pinLat.toFixed(5)}, {pinLon.toFixed(5)}
            </span>
          </div>
          <div
            ref={mapContainerRef}
            className="h-52 w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100"
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              placeholder="Address label (e.g., Library North Entrance)"
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#FC8019] focus:outline-none"
            />
            <input
              type="text"
              value={customDisplay}
              onChange={(e) => setCustomDisplay(e.target.value)}
              placeholder="Landmark / delivery note"
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#FC8019] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          {token && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void applyAndClose(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Bookmark className="h-3.5 w-3.5 text-[#FC8019]" />
              Save &amp; Use Address
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => void applyAndClose(false)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FC8019] px-5 py-2 text-xs font-semibold text-white hover:bg-[#e56e0b]"
          >
            <Check className="h-3.5 w-3.5" />
            Confirm Location
          </button>
        </div>
      </div>
    </div>
  );
}
