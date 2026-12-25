from __future__ import annotations

from datetime import datetime, timedelta

import httpx
import pytest

from agents.traffic_provider import TomTomTrafficProvider, TrafficAPIBudgetGuard
from agents.weather_provider import OpenMeteoWeatherProvider
from config import IST_TZ
from core.environment_manager import EnvironmentManager
from core.graph import DirectedWeightedGraph
from database.cache import SQLiteCacheManager


def _env_handler(request: httpx.Request) -> httpx.Response:
    url = str(request.url)
    if "tomtom.com" in url:
        return httpx.Response(
            200,
            json={
                "flowSegmentData": {
                    "frc": "FRC3",
                    "currentSpeed": 18.0,
                    "freeFlowSpeed": 36.0,
                    "currentTravelTime": 100,
                    "freeFlowTravelTime": 50,
                    "confidence": 0.9,
                    "roadClosure": False,
                    "coordinates": {
                        "coordinate": [
                            {"latitude": 17.5165, "longitude": 78.6272},
                            {"latitude": 17.5198, "longitude": 78.6305},
                            {"latitude": 17.5230, "longitude": 78.6338},
                        ]
                    },
                }
            },
        )
    return httpx.Response(
        200,
        json={
            "current": {
                "time": "2026-12-12T12:00",
                "temperature_2m": 24.0,
                "apparent_temperature": 24.5,
                "precipitation": 2.0,
                "rain": 2.0,
                "weather_code": 63,
                "wind_speed_10m": 15.0,
                "wind_gusts_10m": 20.0,
            },
            "hourly": {
                "time": [
                    (datetime.now(IST_TZ).replace(minute=0, second=0, microsecond=0) + timedelta(hours=5)).strftime(
                        "%Y-%m-%dT%H:00"
                    )
                ],
                "temperature_2m": [23.0],
                "apparent_temperature": [23.5],
                "precipitation": [0.0],
                "rain": [0.0],
                "weather_code": [0],
                "wind_speed_10m": [10.0],
                "wind_gusts_10m": [14.0],
            },
        },
    )


@pytest.mark.asyncio
async def test_environment_manager_evaluation_future_filtering_and_graph_update(tmp_path):
    cache = SQLiteCacheManager(db_path=tmp_path / "env_mgr.db")
    await cache.initialize()
    client = httpx.AsyncClient(transport=httpx.MockTransport(_env_handler))

    traffic_provider = TomTomTrafficProvider(
        api_key="demo-key",
        cache=cache,
        budget_guard=TrafficAPIBudgetGuard(enabled=True, max_requests_per_day=50, max_requests_per_month=500),
        client=client,
    )
    weather_provider = OpenMeteoWeatherProvider(enabled=True, cache=cache, client=client)
    mgr = EnvironmentManager(traffic_provider=traffic_provider, weather_provider=weather_provider)

    route = [[17.5165, 78.6272], [17.5198, 78.6305], [17.5230, 78.6338]]
    try:
        # Immediate evaluation: TomTom 2.0x dominates 1.2x moderate rain without double counting
        ev_now = await mgr.evaluate_route(route, rider_id="R1", route_version=1)
        assert len(ev_now.segment_multipliers) == 2
        assert ev_now.segment_multipliers[0] == 2.0
        assert ev_now.weather_adjustment.severity == "MODERATE_RAIN"
        assert all(s.avoided_double_counting for s in ev_now.segment_states)

        # Manual override on segment 1 preserves 3.5x chaos despite external evaluation
        mgr.record_manual_override("R1", 1, 1, 3.5)
        ev_chaos = await mgr.evaluate_route(route, rider_id="R1", route_version=1)
        assert ev_chaos.used_manual_override is True
        assert ev_chaos.segment_multipliers[1] == 3.5
        assert ev_chaos.segment_states[1].provider == "manual_chaos"

        # Far future (>2h) scheduled order omits live traffic projection & uses forecast weather
        far_future = datetime.now(IST_TZ).replace(minute=0, second=0, microsecond=0) + timedelta(hours=5)
        ev_future = await mgr.evaluate_route(route, target_time=far_future)
        assert ev_future.flow_segments == []
        assert ev_future.weather_observation is not None
        assert ev_future.weather_observation.is_forecast is True
        assert ev_future.segment_multipliers == [1.0, 1.0]

        # Apply multipliers & closures onto DirectedWeightedGraph
        g = DirectedWeightedGraph(street_rerouting_supported=True)
        g.add_node("n0", 17.5165, 78.6272)
        g.add_node("n1", 17.5198, 78.6305)
        g.add_node("n2", 17.5230, 78.6338)
        g.add_edge("n0", "n1", distance_meters=450.0, base_duration_seconds=45.0, geometry_coords=[[17.5165, 78.6272], [17.5198, 78.6305]])
        g.add_edge("n1", "n2", distance_meters=450.0, base_duration_seconds=45.0, geometry_coords=[[17.5198, 78.6305], [17.5230, 78.6338]])

        updated = mgr.apply_to_graph(g, ["n0", "n1", "n2"], [2.0, 3.5], closed_indices=[1])
        assert updated == 2
        assert g.adj["n0"][0].traffic_multiplier == 2.0
        assert g.adj["n1"][0].available is False
    finally:
        await client.aclose()
        await cache.close()
