from __future__ import annotations

from datetime import datetime

from config import IST_TZ
from core.weather_engine import (
    WeatherAdjustmentConfig,
    WeatherIntelligenceEngine,
    combine_traffic_and_weather_multiplier,
)
from models.environment import WeatherObservation


def _obs(rain_mm: float = 0.0, code: int = 0, wind: float = 10.0, gusts: float = 12.0) -> WeatherObservation:
    now = datetime.now(IST_TZ).isoformat()
    return WeatherObservation(
        lat=17.52,
        lon=78.63,
        temperature_c=27.0,
        apparent_temperature_c=28.0,
        precipitation_mm=rain_mm,
        rain_mm=rain_mm,
        weather_code=code,
        wind_speed_kmh=wind,
        wind_gusts_kmh=gusts,
        observation_time=now,
        retrieved_at=now,
        is_forecast=False,
        data_source="WEATHER_MODEL",
    )


def test_weather_engine_severity_tiers_and_sensitivities():
    engine = WeatherIntelligenceEngine(WeatherAdjustmentConfig())

    unavailable = engine.evaluate(None)
    assert unavailable.severity == "UNKNOWN"
    assert unavailable.weather_multiplier == 1.0
    assert unavailable.data_source == "UNAVAILABLE"

    clear = engine.evaluate(_obs(rain_mm=0.0, code=0, wind=8.0))
    assert clear.severity == "CLEAR"
    assert clear.weather_multiplier == 1.0
    assert clear.unsafe_conditions is False
    assert clear.is_simulation_adjustment is True

    light = engine.evaluate(_obs(rain_mm=0.6, code=61), temperature_sensitivity="LOW", packaging_sensitivity="HIGH")
    assert light.severity == "LIGHT_RAIN"
    assert light.weather_multiplier == 1.10
    assert light.packaging_advisory is not None

    moderate = engine.evaluate(_obs(rain_mm=2.2, code=63), temperature_sensitivity="HIGH")
    assert moderate.severity == "MODERATE_RAIN"
    assert moderate.weather_multiplier == 1.20
    assert moderate.temperature_sensitivity_impact == "MODERATE"

    heavy = engine.evaluate(_obs(rain_mm=5.5, code=65), temperature_sensitivity="CRITICAL")
    assert heavy.severity == "HEAVY_RAIN"
    assert heavy.weather_multiplier == 1.40
    assert heavy.temperature_sensitivity_impact == "HIGH"

    storm = engine.evaluate(_obs(rain_mm=12.0, code=95, gusts=62.0))
    assert storm.severity == "STORM"
    assert storm.unsafe_conditions is True
    assert storm.weather_multiplier == 1.40


def test_combine_traffic_and_weather_prevents_double_counting():
    engine = WeatherIntelligenceEngine(WeatherAdjustmentConfig())
    heavy = engine.evaluate(_obs(rain_mm=5.0, code=65))  # 1.4x

    # Case 1: Live traffic already shows 2.2x slowdown -> do NOT multiply (2.2 * 1.4 = 3.08x)
    eff_live, avoided_live = combine_traffic_and_weather_multiplier(
        traffic_multiplier=2.2,
        traffic_source="LIVE_TRAFFIC",
        weather_adjustment=heavy,
    )
    assert avoided_live is True
    assert eff_live == 2.2

    # Case 2: Live traffic unavailable -> apply simulation weather factor 1.4x
    eff_unavail, avoided_unavail = combine_traffic_and_weather_multiplier(
        traffic_multiplier=1.0,
        traffic_source="UNAVAILABLE",
        weather_adjustment=heavy,
    )
    assert avoided_unavail is False
    assert eff_unavail == 1.4

    # Case 3: Manual chaos injection always dominates cleanly
    eff_manual, avoided_manual = combine_traffic_and_weather_multiplier(
        traffic_multiplier=3.0,
        traffic_source="MANUAL_CHAOS",
        weather_adjustment=heavy,
    )
    assert avoided_manual is True
    assert eff_manual == 3.0
