from __future__ import annotations

from datetime import datetime, timedelta

import httpx
import pytest

from agents.weather_provider import OpenMeteoWeatherProvider
from config import IST_TZ
from database.cache import SQLiteCacheManager


@pytest.mark.asyncio
async def test_open_meteo_current_and_future_forecast_and_caching(tmp_path):
    cache = SQLiteCacheManager(db_path=tmp_path / "weather_cache.db")
    await cache.initialize()

    calls = {"n": 0}
    future_dt = datetime.now(IST_TZ).replace(minute=0, second=0, microsecond=0) + timedelta(hours=3)
    future_str = future_dt.strftime("%Y-%m-%dT%H:00")

    def _handler(request: httpx.Request) -> httpx.Response:
        calls["n"] += 1
        return httpx.Response(
            200,
            json={
                "current": {
                    "time": "2026-12-12T12:00",
                    "temperature_2m": 28.4,
                    "apparent_temperature": 30.1,
                    "precipitation": 2.4,
                    "rain": 2.4,
                    "weather_code": 63,
                    "wind_speed_10m": 18.0,
                    "wind_gusts_10m": 25.0,
                },
                "hourly": {
                    "time": [future_str],
                    "temperature_2m": [25.0],
                    "apparent_temperature": [26.2],
                    "precipitation": [6.5],
                    "rain": [6.5],
                    "weather_code": [65],
                    "wind_speed_10m": [28.0],
                    "wind_gusts_10m": [42.0],
                },
            },
        )

    client = httpx.AsyncClient(transport=httpx.MockTransport(_handler))
    provider = OpenMeteoWeatherProvider(
        enabled=True,
        cache=cache,
        refresh_seconds=900,
        client=client,
    )

    try:
        # 1. Immediate delivery -> current model observation
        obs_cur, err_cur = await provider.get_weather(17.5205, 78.6312)
        assert err_cur is None
        assert obs_cur is not None
        assert obs_cur.is_forecast is False
        assert obs_cur.data_source == "WEATHER_MODEL"
        assert obs_cur.cache_status == "MISS"
        assert obs_cur.rain_mm == 2.4
        assert obs_cur.wind_speed_kmh == 18.0
        assert "Open-Meteo" in obs_cur.attribution
        assert calls["n"] == 1

        # 2. Second immediate query -> SQLite cache hit
        obs_hit, err_hit = await provider.get_weather(17.5205, 78.6312)
        assert err_hit is None
        assert obs_hit is not None
        assert obs_hit.cache_status == "HIT"
        assert calls["n"] == 1

        # 3. Future scheduled query -> hourly forecast matching future_dt
        obs_fut, err_fut = await provider.get_weather(17.5205, 78.6312, target_time=future_dt)
        assert err_fut is None
        assert obs_fut is not None
        assert obs_fut.is_forecast is True
        assert obs_fut.data_source == "WEATHER_FORECAST"
        assert obs_fut.rain_mm == 6.5
        assert obs_fut.weather_code == 65
        assert calls["n"] == 2
    finally:
        await client.aclose()
        await cache.close()


@pytest.mark.asyncio
async def test_open_meteo_outage_and_invalid_payload_fallbacks(tmp_path):
    def _bad_payload_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"unexpected": {}})

    client_bad = httpx.AsyncClient(transport=httpx.MockTransport(_bad_payload_handler))
    provider_bad = OpenMeteoWeatherProvider(enabled=True, client=client_bad)
    try:
        obs, err = await provider_bad.get_weather(17.52, 78.63)
        assert obs is None
        assert err == "invalid_open_meteo_payload"
    finally:
        await client_bad.aclose()

    def _timeout_handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("timeout", request=request)

    client_timeout = httpx.AsyncClient(transport=httpx.MockTransport(_timeout_handler))
    provider_timeout = OpenMeteoWeatherProvider(enabled=True, client=client_timeout)
    try:
        obs_t, err_t = await provider_timeout.get_weather(17.52, 78.63)
        assert obs_t is None
        assert err_t == "open_meteo_timeout"
    finally:
        await client_timeout.aclose()

    provider_off = OpenMeteoWeatherProvider(enabled=False)
    obs_off, err_off = await provider_off.get_weather(17.52, 78.63)
    assert obs_off is None
    assert err_off == "weather_disabled"
