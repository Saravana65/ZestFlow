from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field

CongestionCategory = Literal[
    "FREE_FLOW",
    "MODERATE",
    "HEAVY",
    "SEVERE",
    "CLOSED",
    "UNKNOWN",
]

EnvironmentDataSource = Literal[
    "LIVE_TRAFFIC",
    "CACHED_TRAFFIC",
    "WEATHER_MODEL",
    "WEATHER_FORECAST",
    "MANUAL_CHAOS",
    "SIMULATION_ESTIMATE",
    "UNAVAILABLE",
]

WeatherSeverity = Literal[
    "CLEAR",
    "LIGHT_RAIN",
    "MODERATE_RAIN",
    "HEAVY_RAIN",
    "STORM",
    "HIGH_WIND",
    "UNKNOWN",
]


class TomTomFlowSegment(BaseModel):
    query_lat: float = Field(..., ge=-90.0, le=90.0)
    query_lon: float = Field(..., ge=-180.0, le=180.0)
    frc: str = "UNKNOWN"
    current_speed_kmh: float = Field(..., ge=0.0)
    free_flow_speed_kmh: float = Field(..., ge=0.0)
    current_travel_time_s: float = Field(..., ge=0.0)
    free_flow_travel_time_s: float = Field(..., ge=0.0)
    confidence: float = Field(default=0.0, ge=0.0, le=1.0)
    road_closure: bool = False
    coordinates: list[list[float]] = Field(default_factory=list)
    retrieved_at: str
    data_source: EnvironmentDataSource = "LIVE_TRAFFIC"
    cache_status: Literal["HIT", "MISS", "BYPASS"] = "MISS"


class TomTomIncident(BaseModel):
    incident_id: str
    category: str
    severity: int = Field(default=1, ge=0, le=4)
    description: str = ""
    road_closed: bool = False
    coordinates: list[list[float]] = Field(default_factory=list)
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    retrieved_at: str
    data_source: EnvironmentDataSource = "LIVE_TRAFFIC"


class TrafficSegmentAssessment(BaseModel):
    segment_index: int = Field(..., ge=0)
    multiplier: float = Field(default=1.0, ge=1.0)
    category: CongestionCategory = "UNKNOWN"
    confidence: float = Field(default=0.0, ge=0.0, le=1.0)
    road_closed: bool = False
    matched_distance_m: Optional[float] = None
    bearing_diff_deg: Optional[float] = None
    data_source: EnvironmentDataSource = "UNAVAILABLE"
    manual_override_active: bool = False


class WeatherObservation(BaseModel):
    lat: float = Field(..., ge=-90.0, le=90.0)
    lon: float = Field(..., ge=-180.0, le=180.0)
    temperature_c: Optional[float] = None
    apparent_temperature_c: Optional[float] = None
    precipitation_mm: float = Field(default=0.0, ge=0.0)
    rain_mm: float = Field(default=0.0, ge=0.0)
    weather_code: Optional[int] = None
    wind_speed_kmh: float = Field(default=0.0, ge=0.0)
    wind_gusts_kmh: float = Field(default=0.0, ge=0.0)
    observation_time: str
    retrieved_at: str
    is_forecast: bool = False
    data_source: EnvironmentDataSource = "WEATHER_MODEL"
    cache_status: Literal["HIT", "MISS", "BYPASS"] = "MISS"
    attribution: str = "Weather data by Open-Meteo.com (CC BY 4.0)"


class WeatherAdjustmentResult(BaseModel):
    severity: WeatherSeverity = "UNKNOWN"
    weather_multiplier: float = Field(default=1.0, ge=1.0, le=3.0)
    uncertainty_factor: float = Field(default=0.0, ge=0.0, le=1.0)
    unsafe_conditions: bool = False
    temperature_sensitivity_impact: Literal["NONE", "LOW", "MODERATE", "HIGH"] = "NONE"
    packaging_advisory: Optional[str] = None
    data_source: EnvironmentDataSource = "SIMULATION_ESTIMATE"
    is_simulation_adjustment: bool = True
    notes: str = ""


class EnvironmentalState(BaseModel):
    location: list[float]
    provider: str
    data_source: EnvironmentDataSource
    retrieved_at: str
    observation_timestamp: Optional[str] = None
    expires_at: Optional[str] = None
    confidence: float = Field(default=0.0, ge=0.0, le=1.0)
    traffic_multiplier: float = Field(default=1.0, ge=1.0)
    traffic_category: CongestionCategory = "UNKNOWN"
    weather_multiplier: float = Field(default=1.0, ge=1.0)
    weather_severity: WeatherSeverity = "UNKNOWN"
    effective_travel_multiplier: float = Field(default=1.0, ge=1.0)
    road_available: bool = True
    avoided_double_counting: bool = True


class RerouteDecision(BaseModel):
    rider_id: str
    rerouted: bool
    reason: str
    old_route_version: int
    new_route_version: int
    old_eta_mins: float
    new_eta_mins: float
    improvement_pct: float = 0.0
    executed_algorithm: str = "A_STAR"
    preserved_completed_stops: int = 0
    cooldown_blocked: bool = False
    no_alternative_available: bool = False


class EnvironmentStatusResponse(BaseModel):
    tomtom_enabled: bool
    tomtom_key_configured: bool
    weather_enabled: bool
    rerouting_enabled: bool
    requests_today: int
    max_requests_per_day: int
    requests_month: int
    max_requests_per_month: int
    circuit_open: bool
    last_fallback_reason: Optional[str] = None
    active_observations: int = 0
    cache_stats: dict[str, object] = Field(default_factory=dict)


class TrafficEndpointResponse(BaseModel):
    location: list[float]
    provider: str
    data_source: EnvironmentDataSource
    flow_segment: Optional[TomTomFlowSegment] = None
    traffic_multiplier: float
    category: CongestionCategory
    confidence: float
    incidents: list[TomTomIncident] = Field(default_factory=list)
    note: Optional[str] = None


class WeatherEndpointResponse(BaseModel):
    observation: Optional[WeatherObservation] = None
    adjustment: WeatherAdjustmentResult
    note: Optional[str] = None
