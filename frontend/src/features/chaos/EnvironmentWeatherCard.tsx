import { CloudRain, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useAsyncData } from '../../hooks/useAsyncData';
import { fetchEnvironmentStatus, fetchWeather } from '../../services/apiClient';

const DEFAULT_CAMPUS_LAT = 17.52;
const DEFAULT_CAMPUS_LON = 78.63;

export function EnvironmentWeatherCard() {
  const [refreshTick, setRefreshTick] = useState(0);

  const statusQuery = useAsyncData(`env-status:${String(refreshTick)}`, (signal) =>
    fetchEnvironmentStatus({ signal }),
  );
  const weatherQuery = useAsyncData(`env-weather:${String(refreshTick)}`, (signal) =>
    fetchWeather(DEFAULT_CAMPUS_LAT, DEFAULT_CAMPUS_LON, { signal }),
  );

  const loading = statusQuery.loading || weatherQuery.loading;
  const error = statusQuery.error ?? weatherQuery.error;
  const status = statusQuery.data;
  const weather = weatherQuery.data;
  const obs = weather?.observation;

  return (
    <section
      aria-label="Environmental Intelligence"
      className="rounded-xl border border-[#E5E5E5] bg-white p-4 space-y-3"
    >
      <div className="flex items-center justify-between border-b border-[#F5F5F5] pb-2.5">
        <div className="flex items-center gap-2">
          <CloudRain className="h-4 w-4 text-[#FC8019]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-[#171717]">Weather &amp; Environment</h2>
        </div>
        <button
          type="button"
          onClick={() => {
            setRefreshTick((t) => t + 1);
          }}
          className="inline-flex items-center gap-1 rounded-md border border-[#E5E5E5] bg-[#F5F5F5] px-2 py-1 text-[11px] font-medium text-[#171717] hover:border-[#FC8019]"
        >
          <RefreshCw className="h-3 w-3 text-[#FC8019]" aria-hidden="true" />
          Refresh
        </button>
      </div>

      {loading && <div className="h-20 animate-pulse rounded-lg bg-[#F5F5F5]" />}

      {!loading && error && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
          Environmental telemetry unavailable: {error}
        </p>
      )}

      {!loading && !error && (
        <div className="space-y-2.5 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-[#E5E5E5] bg-[#F5F5F5]/60 p-2.5">
              <div className="text-[11px] text-neutral-500">Weather Multiplier</div>
              <div className="mt-0.5 font-mono font-semibold text-[#171717]">
                {weather ? `${weather.adjustment.weather_multiplier.toFixed(2)}x` : 'Unavailable'} (
                {weather?.adjustment.severity ?? 'UNKNOWN'})
              </div>
            </div>
            <div className="rounded-lg border border-[#E5E5E5] bg-[#F5F5F5]/60 p-2.5">
              <div className="text-[11px] text-neutral-500">Conditions</div>
              <div className="mt-0.5 font-mono font-semibold text-[#171717]">
                {obs && obs.temperature_c !== null && obs.temperature_c !== undefined
                  ? `${obs.temperature_c.toFixed(1)}°C · Rain ${obs.rain_mm.toFixed(1)}mm`
                  : 'Provider unavailable'}
              </div>
            </div>
          </div>

          {obs && (
            <p className="text-[11px] text-neutral-500">
              Source: {obs.data_source} ({obs.is_forecast ? 'Forecast model' : 'Observed'}) ·{' '}
              {obs.attribution} · Retrieved {obs.retrieved_at.slice(11, 19)}
            </p>
          )}

          {status && (
            <p className="text-[11px] text-neutral-500">
              Providers: Weather {status.weather_enabled ? 'enabled' : 'disabled'} · TomTom{' '}
              {status.tomtom_enabled ? 'enabled' : 'disabled'} · Rerouting{' '}
              {status.rerouting_enabled ? 'enabled' : 'disabled'}
              {status.circuit_open ? ' (circuit open)' : ''}
            </p>
          )}

          <p className="text-[10px] text-neutral-400">
            Read-only environmental telemetry (no weather mutation endpoint on backend).
          </p>
        </div>
      )}
    </section>
  );
}
