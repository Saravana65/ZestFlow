from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

import httpx

from config import IST_TZ
from database.cache import SQLiteCacheManager
from models.environment import WeatherObservation


class OpenMeteoWeatherProvider:
    """
    Async client for the Open-Meteo Forecast API (https://api.open-meteo.com/v1/forecast).
    Supports both current model observations (immediate delivery) and hourly forecasts
    (future scheduled delivery), cached with configurable TTL and request coalescing.
    """

    def __init__(
        self,
        enabled: bool = True,
        base_url: str = "https://api.open-meteo.com/v1/forecast",
        cache: Optional[SQLiteCacheManager] = None,
        timeout_seconds: float = 10.0,
        refresh_seconds: int = 900,
        client: Optional[httpx.AsyncClient] = None,
    ) -> None:
        self.enabled = enabled
        self.base_url = (base_url or "https://api.open-meteo.com/v1/forecast").rstrip("/")
        self.cache = cache
        self.timeout_seconds = max(1.0, float(timeout_seconds))
        self.refresh_seconds = max(60, int(refresh_seconds))
        self._client = client
        self._external_client = client is not None

    def _get_client(self) -> httpx.AsyncClient:
        if self._client is None:
            self._client = httpx.AsyncClient(timeout=self.timeout_seconds)
        return self._client

    async def aclose(self) -> None:
        if self._client is not None and not self._external_client:
            await self._client.aclose()
            self._client = None

    @staticmethod
    def _validate_iso_ts(raw_ts: Optional[str]) -> Optional[str]:
        if not raw_ts or not isinstance(raw_ts, str):
            return None
        try:
            dt = datetime.fromisoformat(raw_ts)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=IST_TZ)
            return dt.astimezone(IST_TZ).isoformat()
        except ValueError:
            return None

    async def get_weather(
        self,
        lat: float,
        lon: float,
        target_time: Optional[datetime] = None,
    ) -> tuple[Optional[WeatherObservation], Optional[str]]:
        if not self.enabled:
            return None, "weather_disabled"

        grid_lat = round(float(lat), 2)
        grid_lon = round(float(lon), 2)
        hour_bucket = (
            target_time.astimezone(IST_TZ).strftime("%Y-%m-%dT%H:00")
            if target_time is not None
            else "current"
        )
        cache_key = f"om_weather:{grid_lat:.2f},{grid_lon:.2f}|{hour_bucket}"

        if self.cache is not None:
            cached = await self.cache.get_environment(cache_key)
            if cached is not None:
                try:
                    obs = WeatherObservation.model_validate(cached)
                    return obs.model_copy(update={"cache_status": "HIT"}), None
                except Exception:
                    pass

        async def _fetch() -> tuple[Optional[WeatherObservation], Optional[str]]:
            if self.cache is not None:
                second = await self.cache.get_environment(cache_key)
                if second is not None:
                    try:
                        obs = WeatherObservation.model_validate(second)
                        return obs.model_copy(update={"cache_status": "HIT"}), None
                    except Exception:
                        pass

            params = {
                "latitude": f"{grid_lat:.4f}",
                "longitude": f"{grid_lon:.4f}",
                "current": "temperature_2m,apparent_temperature,precipitation,rain,weather_code,wind_speed_10m,wind_gusts_10m",
                "hourly": "temperature_2m,apparent_temperature,precipitation,rain,weather_code,wind_speed_10m,wind_gusts_10m",
                "timezone": "Asia/Kolkata",
                "forecast_days": 3,
            }
            client = self._get_client()
            now_iso = datetime.now(IST_TZ).isoformat()
            try:
                resp = await client.get(self.base_url, params=params, timeout=self.timeout_seconds)
                if resp.status_code != 200:
                    return None, f"open_meteo_http_{resp.status_code}"
                payload: dict[str, Any] = resp.json()
            except httpx.TimeoutException:
                return None, "open_meteo_timeout"
            except Exception:
                return None, "open_meteo_request_error"

            obs: Optional[WeatherObservation] = None
            if target_time is not None and isinstance(payload.get("hourly"), dict):
                hourly = payload["hourly"]
                times = hourly.get("time") or []
                target_prefix = target_time.astimezone(IST_TZ).strftime("%Y-%m-%dT%H:00")
                idx = -1
                for i, t_str in enumerate(times):
                    if isinstance(t_str, str) and t_str.startswith(target_prefix):
                        idx = i
                        break
                if idx >= 0:
                    obs_ts = self._validate_iso_ts(times[idx]) or now_iso
                    obs = WeatherObservation(
                        lat=grid_lat,
                        lon=grid_lon,
                        temperature_c=self._get_idx(hourly, "temperature_2m", idx),
                        apparent_temperature_c=self._get_idx(hourly, "apparent_temperature", idx),
                        precipitation_mm=max(0.0, float(self._get_idx(hourly, "precipitation", idx) or 0.0)),
                        rain_mm=max(0.0, float(self._get_idx(hourly, "rain", idx) or 0.0)),
                        weather_code=(
                            int(self._get_idx(hourly, "weather_code", idx))
                            if self._get_idx(hourly, "weather_code", idx) is not None
                            else None
                        ),
                        wind_speed_kmh=max(0.0, float(self._get_idx(hourly, "wind_speed_10m", idx) or 0.0)),
                        wind_gusts_kmh=max(0.0, float(self._get_idx(hourly, "wind_gusts_10m", idx) or 0.0)),
                        observation_time=obs_ts,
                        retrieved_at=now_iso,
                        is_forecast=True,
                        data_source="WEATHER_FORECAST",
                        cache_status="MISS",
                    )

            if obs is None and isinstance(payload.get("current"), dict):
                cur = payload["current"]
                obs_ts = self._validate_iso_ts(cur.get("time")) or now_iso
                obs = WeatherObservation(
                    lat=grid_lat,
                    lon=grid_lon,
                    temperature_c=(
                        float(cur["temperature_2m"]) if cur.get("temperature_2m") is not None else None
                    ),
                    apparent_temperature_c=(
                        float(cur["apparent_temperature"])
                        if cur.get("apparent_temperature") is not None
                        else None
                    ),
                    precipitation_mm=max(0.0, float(cur.get("precipitation") or 0.0)),
                    rain_mm=max(0.0, float(cur.get("rain") or 0.0)),
                    weather_code=(
                        int(cur["weather_code"]) if cur.get("weather_code") is not None else None
                    ),
                    wind_speed_kmh=max(0.0, float(cur.get("wind_speed_10m") or 0.0)),
                    wind_gusts_kmh=max(0.0, float(cur.get("wind_gusts_10m") or 0.0)),
                    observation_time=obs_ts,
                    retrieved_at=now_iso,
                    is_forecast=False,
                    data_source="WEATHER_MODEL",
                    cache_status="MISS",
                )

            if obs is None:
                return None, "invalid_open_meteo_payload"

            if self.cache is not None:
                await self.cache.set_environment(
                    cache_key=cache_key,
                    provider="open_meteo",
                    payload=obs.model_dump(mode="json"),
                    ttl_seconds=self.refresh_seconds,
                )
            return obs, None

        if self.cache is not None:
            return await self.cache.coalesce(f"env:{cache_key}", _fetch)
        return await _fetch()

    @staticmethod
    def _get_idx(hourly: dict[str, Any], field: str, idx: int) -> Optional[float]:
        arr = hourly.get(field)
        if not isinstance(arr, list) or idx >= len(arr) or arr[idx] is None:
            return None
        return float(arr[idx])
