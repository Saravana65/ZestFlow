from __future__ import annotations

from datetime import datetime, timedelta

import httpx
import pytest

from agents.traffic_provider import TomTomTrafficProvider, TrafficAPIBudgetGuard
from agents.weather_provider import OpenMeteoWeatherProvider
from config import IST_TZ
from core.environment_benchmark import run_all_environment_benchmarks
from core.environment_manager import EnvironmentManager
from core.pooling import PoolingEngine, RiderCandidateState
from core.route_optimizer import MultiStopRouteOptimizer, StopOrderSpec
from core.timely_ordering import TimelyOrderingEngine
from core.traffic_engine import TrafficCongestionEngine
from core.traffic_mapping import TrafficRouteMapper
from core.weather_engine import WeatherAdjustmentConfig, WeatherIntelligenceEngine
from database.cache import SQLiteCacheManager
from sim.state_machine import SimulationEngine


def _mock_transport(request: httpx.Request) -> httpx.Response:
    url = str(request.url)
    if "tomtom.com" in url:
        return httpx.Response(
            200,
            json={
                "flowSegmentData": {
                    "frc": "FRC2",
                    "currentSpeed": 12.0,
                    "freeFlowSpeed": 36.0,
                    "currentTravelTime": 120,
                    "freeFlowTravelTime": 40,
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
                "precipitation": 5.0,
                "rain": 5.0,
                "weather_code": 65,
                "wind_speed_10m": 22.0,
                "wind_gusts_10m": 30.0,
            }
        },
    )


@pytest.mark.asyncio
async def test_simulation_environmental_refresh_preserves_manual_chaos_and_kot_updates(tmp_path):
    cache = SQLiteCacheManager(db_path=tmp_path / "sim_env.db")
    await cache.initialize()
    http_client = httpx.AsyncClient(transport=httpx.MockTransport(_mock_transport))

    env_mgr = EnvironmentManager(
        traffic_provider=TomTomTrafficProvider(
            api_key="demo-key",
            cache=cache,
            budget_guard=TrafficAPIBudgetGuard(enabled=True),
            client=http_client,
        ),
        weather_provider=OpenMeteoWeatherProvider(enabled=True, cache=cache, client=http_client),
        traffic_engine=TrafficCongestionEngine(),
        traffic_mapper=TrafficRouteMapper(),
        weather_engine=WeatherIntelligenceEngine(WeatherAdjustmentConfig()),
    )

    try:
        engine = SimulationEngine(time_scale=10.0, demo_mode=False, environment_manager=env_mgr)
        res = await engine.create_order(
            restaurant="Mehfil Biryani",
            food_item="Chicken Dum Biryani",
            location="Hostel Gate 2",
            route_coords=[[17.5165, 78.6272], [17.5198, 78.6305], [17.5230, 78.6338]],
            kpt_mins=5.0,
            freshness_limit_mins=30.0,
        )
        rider_id = res["rider_id"]
        assert rider_id is not None

        # Inject manual chaos 4.0x on segment 1
        await engine.inject_traffic_jam(rider_id=rider_id, route_version=1, segment_index=1, traffic_multiplier=4.0)
        eval_res = await env_mgr.evaluate_route(
            [[17.5165, 78.6272], [17.5198, 78.6305], [17.5230, 78.6338]],
            rider_id=rider_id,
            route_version=1,
        )
        assert eval_res.segment_multipliers[1] == 4.0

        await engine.apply_environmental_refresh(
            rider_id=rider_id,
            expected_route_version=1,
            segment_multipliers=eval_res.segment_multipliers,
            closed_indices=eval_res.closed_segment_indices,
            weather_uncertainty_factor=eval_res.weather_adjustment.uncertainty_factor,
        )
        snap = engine.get_snapshot()
        rider_data = next(r for r in snap["riders"] if r["rider_id"] == rider_id)
        assert rider_data["segment_traffic_multipliers"][1] == 4.0
        assert rider_data["segment_traffic_multipliers"][0] == 3.0

        # Verify Timely Ordering recalculates earlier KOT trigger when transit time doubles
        timely = TimelyOrderingEngine()
        now_dt = datetime.now(IST_TZ)
        target = now_dt + timedelta(hours=2)
        plan_clear = timely.estimate_schedule(
            restaurant="Mehfil Biryani",
            food_item="Chicken Dum Biryani",
            sim_now=now_dt,
            target_dt=target,
            kpt_mins=12.0,
            min_kpt_mins=10.0,
            max_kpt_mins=18.0,
            transit_mins=10.0,
        )
        plan_rain = timely.estimate_schedule(
            restaurant="Mehfil Biryani",
            food_item="Chicken Dum Biryani",
            sim_now=now_dt,
            target_dt=target,
            kpt_mins=12.0,
            min_kpt_mins=10.0,
            max_kpt_mins=18.0,
            transit_mins=14.0,
        )
        assert datetime.fromisoformat(plan_rain.kot_trigger_time) < datetime.fromisoformat(plan_clear.kot_trigger_time)
    finally:
        await http_client.aclose()
        await cache.close()


@pytest.mark.asyncio
async def test_pooling_rejects_pool_when_traffic_plus_rain_breaches_freshness():
    optimizer = MultiStopRouteOptimizer()
    pooling = PoolingEngine(route_optimizer=optimizer)
    now_dt = datetime.now(IST_TZ)

    existing_order = StopOrderSpec(
        order_id="P1",
        restaurant="Cream Stone",
        location="Hostel Gate 1",
        restaurant_coords=[17.5180, 78.6285],
        drop_coords=[17.5230, 78.6338],
        food_ready_time=now_dt,
        freshness_limit_mins=15.0,
        pooling_suitability="LOW",
    )
    new_order = StopOrderSpec(
        order_id="P2",
        restaurant="Cream Stone",
        location="Hostel Gate 2",
        restaurant_coords=[17.5180, 78.6285],
        drop_coords=[17.5390, 78.6520],  # Far campus gate + heavy 2.8x traffic_factor
        food_ready_time=now_dt,
        freshness_limit_mins=8.0,
        pooling_suitability="LOW",
    )
    rider = RiderCandidateState(
        rider_id="R1",
        lat=17.5165,
        lon=78.6272,
        is_idle=False,
        carrying_capacity=3,
        existing_orders=[existing_order],
    )
    pool_plan = await optimizer.optimize(
        orders=[existing_order, new_order],
        rider_start_coords=[17.5165, 78.6272],
        rider_start_time=now_dt,
        rider_capacity=3,
        active_zone_orders=1,
        traffic_factor=2.8,
        reconstruct_geometry=False,
    )
    assert pool_plan.feasible is False

    # And PoolingEngine respects freshness & rejects pooling against an incompatible tight order
    decision = await pooling.evaluate_order_pooling(
        new_order=new_order,
        candidate_riders=[rider],
        idle_rider_coords=[17.5165, 78.6272],
        now=now_dt,
        active_zone_orders=1,
        reconstruct_geometry=False,
    )
    assert decision.should_pool is False


def test_environment_endpoints_and_ws_snapshot_compliance(client):
    import asyncio
    import main as main_module

    orig_w_client = main_module.weather_provider._client
    orig_w_ext = main_module.weather_provider._external_client
    orig_w_enabled = main_module.weather_provider.enabled
    orig_tt_client = main_module.tomtom_provider._client
    orig_tt_ext = main_module.tomtom_provider._external_client
    orig_tt_key = main_module.tomtom_provider._api_key
    orig_tt_enabled = main_module.tomtom_provider.budget_guard.enabled

    http_client = httpx.AsyncClient(transport=httpx.MockTransport(_mock_transport))
    main_module.weather_provider._client = http_client
    main_module.weather_provider._external_client = True
    main_module.weather_provider.enabled = True
    main_module.tomtom_provider._client = http_client
    main_module.tomtom_provider._external_client = True
    main_module.tomtom_provider._api_key = "demo-key"
    main_module.tomtom_provider.budget_guard.enabled = True

    try:
        r_status = client.get("/environment/status")
        assert r_status.status_code == 200
        st = r_status.json()
        assert st["tomtom_enabled"] is True
        assert st["weather_enabled"] is True

        r_traf = client.get("/environment/traffic?lat=17.5165&lon=78.6272")
        assert r_traf.status_code == 200
        tr = r_traf.json()
        assert tr["traffic_multiplier"] == 3.0
        assert tr["category"] == "SEVERE"

        r_wx = client.get("/environment/weather?lat=17.5205&lon=78.6312")
        assert r_wx.status_code == 200
        wx = r_wx.json()
        assert wx["adjustment"]["severity"] == "HEAVY_RAIN"
        assert wx["adjustment"]["weather_multiplier"] == 1.4

        r_state = client.get("/simulation/state")
        assert r_state.status_code == 200
        snap = r_state.json()
        assert set(["sim_time", "active_algorithm", "riders", "orders"]).issubset(snap.keys())
    finally:
        main_module.weather_provider._client = orig_w_client
        main_module.weather_provider._external_client = orig_w_ext
        main_module.weather_provider.enabled = orig_w_enabled
        main_module.tomtom_provider._client = orig_tt_client
        main_module.tomtom_provider._external_client = orig_tt_ext
        main_module.tomtom_provider._api_key = orig_tt_key
        main_module.tomtom_provider.budget_guard.enabled = orig_tt_enabled
        asyncio.run(http_client.aclose())


@pytest.mark.asyncio
async def test_environment_benchmark_all_scenarios_run(tmp_path):
    results = await run_all_environment_benchmarks(str(tmp_path))
    assert len(results) == 7
    names = {r.scenario for r in results}
    assert len(names) == 7
    reroute_res = next(r for r in results if "Alternative Route" in r.scenario)
    assert reroute_res.rerouted is True
