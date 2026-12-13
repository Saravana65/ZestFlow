from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any, Optional, Sequence

from agents.traffic_provider import TomTomTrafficProvider
from agents.weather_provider import OpenMeteoWeatherProvider
from config import IST_TZ
from core.graph import DirectedWeightedGraph
from core.traffic_engine import TrafficCongestionEngine
from core.traffic_mapping import TrafficRouteMapper, select_route_sample_points
from core.weather_engine import (
    WeatherAdjustmentConfig,
    WeatherIntelligenceEngine,
    combine_traffic_and_weather_multiplier,
)
from models.environment import (
    EnvironmentalState,
    EnvironmentStatusResponse,
    TomTomFlowSegment,
    TomTomIncident,
    TrafficEndpointResponse,
    WeatherAdjustmentResult,
    WeatherEndpointResponse,
    WeatherObservation,
)


@dataclass
class RouteEnvironmentEvaluation:
    segment_multipliers: list[float]
    closed_segment_indices: list[int]
    weather_adjustment: WeatherAdjustmentResult
    weather_observation: Optional[WeatherObservation]
    flow_segments: list[TomTomFlowSegment]
    incidents: list[TomTomIncident]
    segment_states: list[EnvironmentalState]
    used_manual_override: bool = False


class EnvironmentManager:
    """
    Centralized environmental intelligence coordinator integrating TomTom Live Traffic,
    Open-Meteo Weather, geographic segment mapping, explicit manual chaos overrides,
    and graph edge weight synchronization.
    """

    def __init__(
        self,
        traffic_provider: TomTomTrafficProvider,
        weather_provider: OpenMeteoWeatherProvider,
        traffic_engine: Optional[TrafficCongestionEngine] = None,
        traffic_mapper: Optional[TrafficRouteMapper] = None,
        weather_engine: Optional[WeatherIntelligenceEngine] = None,
        max_samples_per_route: int = 5,
        traffic_ttl_seconds: int = 120,
        weather_ttl_seconds: int = 900,
    ) -> None:
        self.traffic_provider = traffic_provider
        self.weather_provider = weather_provider
        self.traffic_engine = traffic_engine or TrafficCongestionEngine()
        self.traffic_mapper = traffic_mapper or TrafficRouteMapper(traffic_engine=self.traffic_engine)
        self.weather_engine = weather_engine or WeatherIntelligenceEngine(WeatherAdjustmentConfig())
        self.max_samples_per_route = max(1, int(max_samples_per_route))
        self.traffic_ttl_seconds = max(15, int(traffic_ttl_seconds))
        self.weather_ttl_seconds = max(60, int(weather_ttl_seconds))

        # Manual chaos overrides mapped by (rider_id, route_version) -> {segment_idx: multiplier}
        self._manual_overrides: dict[tuple[str, int], dict[int, float]] = {}
        self.active_observations: dict[str, EnvironmentalState] = {}

    def record_manual_override(
        self, rider_id: str, route_version: int, segment_index: int, multiplier: float
    ) -> None:
        key = (rider_id, route_version)
        self._manual_overrides.setdefault(key, {})[segment_index] = max(1.0, float(multiplier))

    def get_manual_overrides(self, rider_id: str, route_version: int) -> dict[int, float]:
        return dict(self._manual_overrides.get((rider_id, route_version), {}))

    def clear_manual_overrides(self, rider_id: Optional[str] = None) -> None:
        if rider_id is None:
            self._manual_overrides.clear()
            return
        for key in list(self._manual_overrides.keys()):
            if key[0] == rider_id:
                self._manual_overrides.pop(key, None)

    async def evaluate_route(
        self,
        route_coords: Sequence[Sequence[float]],
        target_time: Optional[datetime] = None,
        rider_id: Optional[str] = None,
        route_version: int = 0,
        temperature_sensitivity: str = "MEDIUM",
        packaging_sensitivity: str = "MEDIUM",
    ) -> RouteEnvironmentEvaluation:
        num_segs = max(0, len(route_coords) - 1)
        if num_segs == 0:
            return RouteEnvironmentEvaluation(
                segment_multipliers=[],
                closed_segment_indices=[],
                weather_adjustment=self.weather_engine.evaluate(None),
                weather_observation=None,
                flow_segments=[],
                incidents=[],
                segment_states=[],
            )

        manual_overrides = (
            self.get_manual_overrides(rider_id, route_version) if rider_id is not None else {}
        )

        # Sample points along route for bounded TomTom querying
        samples = select_route_sample_points(route_coords, max_samples=self.max_samples_per_route)
        flows: list[TomTomFlowSegment] = []
        if self.traffic_provider.budget_guard.enabled and self.traffic_provider.has_api_key:
            for _, lat, lon in samples:
                seg, _ = await self.traffic_provider.get_flow_segment(lat, lon)
                if seg is not None:
                    flows.append(seg)

        incidents: list[TomTomIncident] = []
        if self.traffic_provider.budget_guard.incidents_enabled and self.traffic_provider.has_api_key:
            lats = [p[0] for p in route_coords]
            lons = [p[1] for p in route_coords]
            incidents = await self.traffic_provider.get_incidents_in_bbox(
                min(lats), min(lons), max(lats), max(lons)
            )

        # Note: Do NOT project current traffic conditions > 2 hours into future schedules
        now_dt = datetime.now(IST_TZ)
        far_future = target_time is not None and (target_time - now_dt) > timedelta(hours=2)
        if far_future:
            flows = []
            incidents = []

        # Query weather once per route centroid (current for immediate, forecast for future)
        c_lat = round(sum(p[0] for p in route_coords) / len(route_coords), 4)
        c_lon = round(sum(p[1] for p in route_coords) / len(route_coords), 4)
        weather_obs, _ = await self.weather_provider.get_weather(
            c_lat, c_lon, target_time=target_time if target_time and target_time > now_dt else None
        )
        weather_adj = self.weather_engine.evaluate(
            weather_obs,
            temperature_sensitivity=temperature_sensitivity,
            packaging_sensitivity=packaging_sensitivity,
        )

        assessments = self.traffic_mapper.map_observations_to_route(
            route_coords=route_coords,
            flow_segments=flows,
            incidents=incidents,
            manual_overrides=manual_overrides,
        )

        effective_mults: list[float] = []
        closed_indices: list[int] = []
        states: list[EnvironmentalState] = []
        now_iso = now_dt.isoformat()
        exp_iso = (now_dt + timedelta(seconds=self.traffic_ttl_seconds)).isoformat()

        for idx, assess in enumerate(assessments):
            eff_mult, avoided_dc = combine_traffic_and_weather_multiplier(
                traffic_multiplier=assess.multiplier,
                traffic_source=assess.data_source,
                weather_adjustment=weather_adj,
            )
            effective_mults.append(eff_mult)
            if assess.road_closed:
                closed_indices.append(idx)

            mid_lat = round((route_coords[idx][0] + route_coords[idx + 1][0]) / 2.0, 6)
            mid_lon = round((route_coords[idx][1] + route_coords[idx + 1][1]) / 2.0, 6)
            state_obj = EnvironmentalState(
                location=[mid_lat, mid_lon],
                provider=(
                    "manual_chaos"
                    if assess.manual_override_active
                    else ("tomtom" if assess.data_source in ("LIVE_TRAFFIC", "CACHED_TRAFFIC") else "open_meteo_or_baseline")
                ),
                data_source=assess.data_source if assess.data_source != "UNAVAILABLE" else weather_adj.data_source,
                retrieved_at=now_iso,
                observation_timestamp=weather_obs.observation_time if weather_obs else now_iso,
                expires_at=exp_iso,
                confidence=assess.confidence,
                traffic_multiplier=assess.multiplier,
                traffic_category=assess.category,
                weather_multiplier=weather_adj.weather_multiplier,
                weather_severity=weather_adj.severity,
                effective_travel_multiplier=eff_mult,
                road_available=not assess.road_closed,
                avoided_double_counting=avoided_dc,
            )
            states.append(state_obj)
            self.active_observations[f"{mid_lat:.3f},{mid_lon:.3f}"] = state_obj

        return RouteEnvironmentEvaluation(
            segment_multipliers=effective_mults,
            closed_segment_indices=closed_indices,
            weather_adjustment=weather_adj,
            weather_observation=weather_obs,
            flow_segments=flows,
            incidents=incidents,
            segment_states=states,
            used_manual_override=bool(manual_overrides),
        )

    @staticmethod
    def apply_to_graph(
        graph: DirectedWeightedGraph,
        node_path: Sequence[str],
        segment_multipliers: Sequence[float],
        closed_indices: Sequence[int] = (),
    ) -> int:
        """Apply updated multipliers and road closures to matching graph edges."""
        updated = 0
        closed_set = set(closed_indices)
        for idx in range(min(len(segment_multipliers), max(0, len(node_path) - 1))):
            u, v = node_path[idx], node_path[idx + 1]
            try:
                if idx in closed_set:
                    graph.block_edge(u, v)
                else:
                    graph.update_edge_weight(u, v, traffic_multiplier=max(1.0, float(segment_multipliers[idx])))
                updated += 1
            except KeyError:
                continue
        return updated

    async def get_status_payload(self, cache_stats: Optional[dict[str, Any]] = None) -> EnvironmentStatusResponse:
        b = self.traffic_provider.budget_guard
        import time

        return EnvironmentStatusResponse(
            tomtom_enabled=b.enabled,
            tomtom_key_configured=self.traffic_provider.has_api_key,
            weather_enabled=self.weather_provider.enabled,
            rerouting_enabled=True,
            requests_today=b.stats.requests_today,
            max_requests_per_day=b.max_requests_per_day,
            requests_month=b.stats.requests_month,
            max_requests_per_month=b.max_requests_per_month,
            circuit_open=b.stats.circuit_open_until > time.monotonic(),
            last_fallback_reason=b.stats.last_fallback_reason,
            active_observations=len(self.active_observations),
            cache_stats=cache_stats or {},
        )

    async def get_traffic_payload(self, lat: float, lon: float) -> TrafficEndpointResponse:
        flow, reason = await self.traffic_provider.get_flow_segment(lat, lon)
        calc = self.traffic_engine.evaluate_flow_segment(flow)
        return TrafficEndpointResponse(
            location=[round(lat, 6), round(lon, 6)],
            provider="tomtom" if flow else "none",
            data_source=flow.data_source if flow else "UNAVAILABLE",
            flow_segment=flow,
            traffic_multiplier=calc.multiplier,
            category=calc.category,
            confidence=calc.confidence,
            incidents=[],
            note=reason or calc.reason or "TomTom traffic flow observation.",
        )

    async def get_weather_payload(
        self, lat: float, lon: float, target_time: Optional[datetime] = None
    ) -> WeatherEndpointResponse:
        obs, reason = await self.weather_provider.get_weather(lat, lon, target_time=target_time)
        adj = self.weather_engine.evaluate(obs)
        return WeatherEndpointResponse(
            observation=obs,
            adjustment=adj,
            note=reason or adj.notes,
        )
