from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

from models.environment import (
    EnvironmentDataSource,
    WeatherAdjustmentResult,
    WeatherObservation,
    WeatherSeverity,
)


@dataclass(frozen=True)
class WeatherAdjustmentConfig:
    light_rain_multiplier: float = 1.10
    moderate_rain_multiplier: float = 1.20
    heavy_rain_multiplier: float = 1.40
    high_wind_threshold_kmh: float = 35.0
    severe_wind_threshold_kmh: float = 55.0


class WeatherIntelligenceEngine:
    """
    Translates Open-Meteo conditions into explicitly labelled simulation adjustments
    without fabricating weather effects or double-counting observed traffic slowdowns.
    """

    def __init__(self, config: Optional[WeatherAdjustmentConfig] = None) -> None:
        self.config = config or WeatherAdjustmentConfig()

    def evaluate(
        self,
        observation: Optional[WeatherObservation],
        temperature_sensitivity: str = "MEDIUM",
        packaging_sensitivity: str = "MEDIUM",
    ) -> WeatherAdjustmentResult:
        if observation is None:
            return WeatherAdjustmentResult(
                severity="UNKNOWN",
                weather_multiplier=1.0,
                uncertainty_factor=0.0,
                unsafe_conditions=False,
                temperature_sensitivity_impact="NONE",
                data_source="UNAVAILABLE",
                is_simulation_adjustment=True,
                notes="Weather observation unavailable; using neutral baseline (1.0x).",
            )

        rain = max(observation.rain_mm, observation.precipitation_mm)
        wind = max(observation.wind_speed_kmh, observation.wind_gusts_kmh)
        code = observation.weather_code or 0

        severity: WeatherSeverity = "CLEAR"
        mult = 1.0
        uncertainty = 0.05
        unsafe = False

        # WMO thunderstorm codes (95, 96, 99) or torrential rain / severe gusts
        if code in (95, 96, 99) or rain >= 10.0 or wind >= self.config.severe_wind_threshold_kmh:
            severity = "STORM"
            mult = self.config.heavy_rain_multiplier
            uncertainty = 0.30
            unsafe = True
        elif rain >= 4.0 or code in (65, 82):
            severity = "HEAVY_RAIN"
            mult = self.config.heavy_rain_multiplier
            uncertainty = 0.25
        elif rain >= 1.5 or code in (63, 81):
            severity = "MODERATE_RAIN"
            mult = self.config.moderate_rain_multiplier
            uncertainty = 0.15
        elif rain > 0.1 or code in (51, 53, 55, 61, 80):
            severity = "LIGHT_RAIN"
            mult = self.config.light_rain_multiplier
            uncertainty = 0.10
        elif wind >= self.config.high_wind_threshold_kmh:
            severity = "HIGH_WIND"
            mult = self.config.light_rain_multiplier
            uncertainty = 0.12

        temp_impact = "NONE"
        if severity in ("HEAVY_RAIN", "STORM") and temperature_sensitivity in ("HIGH", "CRITICAL"):
            temp_impact = "HIGH"
        elif severity in ("MODERATE_RAIN", "HIGH_WIND") and temperature_sensitivity in ("HIGH", "CRITICAL"):
            temp_impact = "MODERATE"
        elif rain > 0.1:
            temp_impact = "LOW"

        packaging_adv = None
        if rain > 0.1 and packaging_sensitivity in ("MEDIUM", "HIGH", "CRITICAL"):
            packaging_adv = "Waterproof thermal sleeve advised for rain transit (simulation advisory)."

        return WeatherAdjustmentResult(
            severity=severity,
            weather_multiplier=round(mult, 3),
            uncertainty_factor=round(uncertainty, 3),
            unsafe_conditions=unsafe,
            temperature_sensitivity_impact=temp_impact,  # type: ignore[arg-type]
            packaging_advisory=packaging_adv,
            data_source="SIMULATION_ESTIMATE",
            is_simulation_adjustment=True,
            notes=f"Open-Meteo {observation.data_source} ({severity}, rain={rain}mm, wind={wind}km/h).",
        )


def combine_traffic_and_weather_multiplier(
    traffic_multiplier: float,
    traffic_source: EnvironmentDataSource,
    weather_adjustment: WeatherAdjustmentResult,
) -> tuple[float, bool]:
    """
    Combine traffic and weather multipliers WITHOUT double-counting weather slowdown
    already reflected in live observed road speeds:
      - If live/manual traffic slowdown is already present (traffic_multiplier > 1.15),
        take max(traffic_multiplier, weather_multiplier) rather than multiplying both.
      - If traffic is unavailable or free-flow (<= 1.15), apply weather simulation multiplier.
    Returns (effective_multiplier, avoided_double_counting).
    """
    t_mult = max(1.0, float(traffic_multiplier))
    w_mult = max(1.0, float(weather_adjustment.weather_multiplier))

    if traffic_source == "MANUAL_CHAOS":
        return round(t_mult, 3), True
    if traffic_source in ("LIVE_TRAFFIC", "CACHED_TRAFFIC") and t_mult > 1.15:
        return round(max(t_mult, w_mult), 3), True
    if w_mult > 1.0:
        return round(max(t_mult, w_mult), 3), False
    return round(t_mult, 3), True
