# ZestFlow — Open-Meteo Weather Integration

> **Verified Live Check:** A live smoke test against `https://api.open-meteo.com/v1/forecast` at `(17.5205, 78.6312)` succeeded during Phase 8 verification, returning current model conditions (`28.9°C`, `0.0 mm` rain, WMO code `0`, `7.8 km/h` wind, `2026-12-12T12:45:00+05:30`, attributed `"Weather data by Open-Meteo.com (CC BY 4.0)"`). All rain/storm severity multipliers and food-sensitivity responses below are **configurable simulation adjustments**, not empirical delivery-partner speed laws.

## Overview
Weather retrieval and translation live in `backend/agents/weather_provider.py` and `backend/core/weather_engine.py`.

## Open-Meteo API Integration (`OpenMeteoWeatherProvider`)
- **Endpoint:** `https://api.open-meteo.com/v1/forecast` (no API key required).
- **Immediate Orders:** Uses the `current` model payload (`temperature_2m`, `apparent_temperature`, `precipitation`, `rain`, `weather_code`, `wind_speed_10m`, `wind_gusts_10m`), tagged `data_source="WEATHER_MODEL"`, `is_forecast=False`.
- **Scheduled Future Orders:** Matches `target_time` (`Asia/Kolkata` hourly bucket `YYYY-MM-DDTHH:00`) in the `hourly` forecast payload, tagged `data_source="WEATHER_FORECAST"`, `is_forecast=True`.
- **Caching:** Cached in SQLite `environment_cache` quantized to `0.01°` grid cells (`refresh_seconds=900` by default) with single-flight coalescing.
- **Attribution:** Preserves `"Weather data by Open-Meteo.com (CC BY 4.0)"`.

## Configurable Weather Severity Model (`WeatherIntelligenceEngine`)
| Severity | Trigger Condition | Simulation Multiplier (`backend/config.py`) | Uncertainty Factor | Unsafe Conditions Flag |
| :--- | :--- | :---: | :---: | :---: |
| `CLEAR` | Dry, wind < 35 km/h | `1.00x` | `0.05` | `false` |
| `HIGH_WIND` | Wind/gusts >= 35 km/h | `1.10x` | `0.12` | `false` |
| `LIGHT_RAIN` | Rain > 0.1 mm or drizzle WMO codes | `1.10x` (`WEATHER_LIGHT_RAIN_MULTIPLIER`) | `0.10` | `false` |
| `MODERATE_RAIN` | Rain >= 1.5 mm or WMO 63/81 | `1.20x` (`WEATHER_MODERATE_RAIN_MULTIPLIER`) | `0.15` | `false` |
| `HEAVY_RAIN` | Rain >= 4.0 mm or WMO 65/82 | `1.40x` (`WEATHER_HEAVY_RAIN_MULTIPLIER`) | `0.25` | `false` |
| `STORM` | Rain >= 10.0 mm, wind >= 55 km/h, or WMO 95/96/99 | `1.40x` | `0.30` | `true` |

## Preventing Double Counting (`combine_traffic_and_weather_multiplier`)
When live observed traffic (`LIVE_TRAFFIC` / `CACHED_TRAFFIC`) already reflects road slowdown (`multiplier > 1.15`) or manual chaos is active (`MANUAL_CHAOS`), `EnvironmentManager` uses `max(traffic_multiplier, weather_multiplier)` instead of multiplying them together (`avoided_double_counting=True`). When live traffic is `UNAVAILABLE` or free-flow (`<= 1.15`), the simulation weather multiplier applies cleanly.
