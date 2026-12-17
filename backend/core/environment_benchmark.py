from __future__ import annotations

import asyncio
from dataclasses import dataclass
from datetime import datetime, timedelta
import time

import httpx

from agents.traffic_provider import TomTomTrafficProvider, TrafficAPIBudgetGuard
from agents.weather_provider import OpenMeteoWeatherProvider
from config import IST_TZ
from core.environment_manager import EnvironmentManager
from core.graph import DirectedWeightedGraph
from core.traffic_engine import TrafficCongestionEngine
from core.traffic_mapping import TrafficRouteMapper
from core.weather_engine import WeatherAdjustmentConfig, WeatherIntelligenceEngine
from database.cache import SQLiteCacheManager
from sim.state_machine import SimulationEngine

ROUTE_DEMO = [[17.5165, 78.6272], [17.5198, 78.6305], [17.5230, 78.6338]]


@dataclass
class EnvironmentScenarioResult:
    scenario: str
    baseline_transit_mins: float
    adjusted_transit_mins: float
    eta_before_mins: float
    eta_after_mins: float
    rerouted: bool
    freshness_violations: int
    api_requests_consumed: int
    cache_hits: int
    execution_ms: float
    is_simulated_or_fixture: bool = True
    notes: str = ""


def _mock_env_transport(request: httpx.Request) -> httpx.Response:
    url = str(request.url)
    if "tomtom.com" in url:
        return httpx.Response(
            200,
            json={
                "flowSegmentData": {
                    "frc": "FRC3",
                    "currentSpeed": 15.0,
                    "freeFlowSpeed": 45.0,
                    "currentTravelTime": 120,
                    "freeFlowTravelTime": 40,
                    "confidence": 0.92,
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
    if "open-meteo.com" in url:
        return httpx.Response(
            200,
            json={
                "current": {
                    "time": "2026-12-12T12:30",
                    "temperature_2m": 24.5,
                    "apparent_temperature": 25.0,
                    "precipitation": 5.5,
                    "rain": 5.5,
                    "weather_code": 65,
                    "wind_speed_10m": 22.0,
                    "wind_gusts_10m": 32.0,
                }
            },
        )
    return httpx.Response(503, json={"error": "outage"})


async def run_all_environment_benchmarks(tmp_dir_str: str = "data") -> list[EnvironmentScenarioResult]:
    from pathlib import Path

    cache_path = Path(tmp_dir_str) / "env_bench_cache.db"
    cache = SQLiteCacheManager(db_path=cache_path)
    await cache.initialize()
    http_ok = httpx.AsyncClient(transport=httpx.MockTransport(_mock_env_transport))
    http_fail = httpx.AsyncClient(
        transport=httpx.MockTransport(lambda req: httpx.Response(503, json={"error": "down"}))
    )

    results: list[EnvironmentScenarioResult] = []
    try:
        # Scenario A: Normal Delivery (neutral baseline)
        t0 = time.perf_counter()
        eng_a = SimulationEngine(time_scale=10.0, demo_mode=False)
        res_a = await eng_a.create_order(
            restaurant="Mehfil Biryani", food_item="Chicken Dum Biryani", location="Hostel Gate 2", route_coords=ROUTE_DEMO, kpt_mins=8.0
        )
        ord_a = eng_a.orders[res_a["order_id"]]
        base_t = round(sum(ord_a.segment_durations_s) / 60.0, 2)
        results.append(
            EnvironmentScenarioResult(
                scenario="A. Normal Delivery (Baseline)",
                baseline_transit_mins=base_t,
                adjusted_transit_mins=base_t,
                eta_before_mins=ord_a.live_eta_mins,
                eta_after_mins=ord_a.live_eta_mins,
                rerouted=False,
                freshness_violations=0,
                api_requests_consumed=0,
                cache_hits=cache.stats.hits,
                execution_ms=round((time.perf_counter() - t0) * 1000.0, 2),
                notes="neutral 1.0x baseline",
            )
        )

        # Scenario B: Live Traffic Congestion (TomTom fixture 45 -> 15 km/h = 3.0x)
        t0 = time.perf_counter()
        guard_b = TrafficAPIBudgetGuard(enabled=True)
        tt_b = TomTomTrafficProvider(api_key="fixture-key", cache=cache, budget_guard=guard_b, client=http_ok)
        wp_b = OpenMeteoWeatherProvider(enabled=False, cache=cache, client=http_ok)
        env_b = EnvironmentManager(tt_b, wp_b, TrafficCongestionEngine(), TrafficRouteMapper())
        eval_b = await env_b.evaluate_route(ROUTE_DEMO)
        eng_b = SimulationEngine(time_scale=10.0, demo_mode=False, environment_manager=env_b)
        res_b = await eng_b.create_order(
            restaurant="Mehfil Biryani",
            food_item="Chicken Dum Biryani",
            location="Hostel Gate 2",
            route_coords=ROUTE_DEMO,
            kpt_mins=8.0,
            initial_traffic_multipliers=eval_b.segment_multipliers,
        )
        ord_b = eng_b.orders[res_b["order_id"]]
        adj_b = round(
            sum(ord_b.segment_durations_s[i] * eval_b.segment_multipliers[i] for i in range(len(ord_b.segment_durations_s))) / 60.0,
            2,
        )
        results.append(
            EnvironmentScenarioResult(
                scenario="B. Live Traffic Congestion (TomTom fixture)",
                baseline_transit_mins=base_t,
                adjusted_transit_mins=adj_b,
                eta_before_mins=ord_a.live_eta_mins,
                eta_after_mins=ord_b.live_eta_mins,
                rerouted=False,
                freshness_violations=0,
                api_requests_consumed=guard_b.stats.requests_allowed,
                cache_hits=cache.stats.hits,
                execution_ms=round((time.perf_counter() - t0) * 1000.0, 2),
                notes=f"mults={eval_b.segment_multipliers}",
            )
        )

        # Scenario C: Manual Traffic Jam (3.0x via inject_traffic_jam)
        t0 = time.perf_counter()
        eng_c = SimulationEngine(time_scale=10.0, demo_mode=False)
        res_c = await eng_c.create_order(
            restaurant="Mehfil Biryani", food_item="Chicken Dum Biryani", location="Hostel Gate 2", route_coords=ROUTE_DEMO, kpt_mins=8.0
        )
        oid_c = res_c["order_id"]
        rid_c = eng_c.orders[oid_c].rider_id
        eta_c0 = eng_c.orders[oid_c].live_eta_mins
        await eng_c.inject_traffic_jam(rid_c, eng_c.riders[rid_c].route_version, 0, 3.0)
        eta_c1 = eng_c.orders[oid_c].live_eta_mins
        results.append(
            EnvironmentScenarioResult(
                scenario="C. Manual Traffic Jam (3.0x chaos)",
                baseline_transit_mins=base_t,
                adjusted_transit_mins=round(sum(eng_c.riders[rid_c].segment_durations_s[i] * eng_c.riders[rid_c].segment_traffic_multipliers[i] for i in range(2)) / 60.0, 2),
                eta_before_mins=eta_c0,
                eta_after_mins=eta_c1,
                rerouted=False,
                freshness_violations=0,
                api_requests_consumed=0,
                cache_hits=cache.stats.hits,
                execution_ms=round((time.perf_counter() - t0) * 1000.0, 2),
                notes="manual chaos layer enforced",
            )
        )

        # Scenario D: Rainy Weather (Open-Meteo heavy rain fixture = 1.4x)
        t0 = time.perf_counter()
        wp_d = OpenMeteoWeatherProvider(enabled=True, cache=cache, client=http_ok)
        tt_d = TomTomTrafficProvider(budget_guard=TrafficAPIBudgetGuard(enabled=False))
        env_d = EnvironmentManager(tt_d, wp_d, TrafficCongestionEngine(), TrafficRouteMapper(), WeatherIntelligenceEngine(WeatherAdjustmentConfig()))
        eval_d = await env_d.evaluate_route(ROUTE_DEMO)
        adj_d = round(base_t * max(eval_d.segment_multipliers), 2)
        results.append(
            EnvironmentScenarioResult(
                scenario="D. Rainy Weather (Open-Meteo fixture)",
                baseline_transit_mins=base_t,
                adjusted_transit_mins=adj_d,
                eta_before_mins=ord_a.live_eta_mins,
                eta_after_mins=round(ord_a.live_eta_mins + (adj_d - base_t), 2),
                rerouted=False,
                freshness_violations=0,
                api_requests_consumed=0,
                cache_hits=cache.stats.hits,
                execution_ms=round((time.perf_counter() - t0) * 1000.0, 2),
                notes=f"severity={eval_d.weather_adjustment.severity}, mult={eval_d.weather_adjustment.weather_multiplier}x",
            )
        )

        # Scenario E: Alternative Route (2-path graph with congested main road -> reroute)
        t0 = time.perf_counter()
        g = DirectedWeightedGraph(graph_type="osm_road_network", street_rerouting_supported=True)
        g.add_node("R", 17.5165, 78.6272)
        g.add_node("M1", 17.5198, 78.6305)
        g.add_node("M2", 17.5180, 78.6345)
        g.add_node("G", 17.5230, 78.6338)
        g.add_edge("R", "M1", 500.0, 120.0)
        g.add_edge("M1", "G", 500.0, 120.0)
        g.add_edge("R", "M2", 650.0, 150.0)
        g.add_edge("M2", "G", 650.0, 150.0)
        eng_e = SimulationEngine(time_scale=10.0, demo_mode=False, road_graph=g)
        res_e = await eng_e.create_order(
            restaurant="Mehfil Biryani", food_item="Chicken Dum Biryani", location="Hostel Gate 2", route_coords=[[17.5165, 78.6272], [17.5230, 78.6338]], kpt_mins=5.0
        )
        rid_e = eng_e.orders[res_e["order_id"]].rider_id
        ver_before = eng_e.riders[rid_e].route_version
        eta_e0 = eng_e.orders[res_e["order_id"]].live_eta_mins
        await eng_e.inject_traffic_jam(rid_e, ver_before, 0, 5.0)
        ver_after = eng_e.riders[rid_e].route_version
        results.append(
            EnvironmentScenarioResult(
                scenario="E. Alternative Route Selection (A*)",
                baseline_transit_mins=4.0,
                adjusted_transit_mins=round(sum(eng_e.riders[rid_e].segment_durations_s) / 60.0, 2),
                eta_before_mins=eta_e0,
                eta_after_mins=eng_e.orders[res_e["order_id"]].live_eta_mins,
                rerouted=(ver_after > ver_before),
                freshness_violations=0,
                api_requests_consumed=0,
                cache_hits=cache.stats.hits,
                execution_ms=round((time.perf_counter() - t0) * 1000.0, 2),
                notes=f"route_version {ver_before}->{ver_after}, path={eng_e.riders[rid_e].graph_node_path}",
            )
        )

        # Scenario F: Scheduled Lunch Order environmental recalculation
        t0 = time.perf_counter()
        eng_f = SimulationEngine(time_scale=10.0, demo_mode=False)
        eng_f.sim_clock = datetime(2026, 12, 12, 12, 0, tzinfo=IST_TZ)
        lunch = datetime(2026, 12, 12, 12, 45, tzinfo=IST_TZ)
        imm_f = await eng_f.create_order(restaurant="Pista House", food_item="Haleem", location="Main Gate", route_coords=ROUTE_DEMO, kpt_mins=5.0)
        sched_f = await eng_f.create_order(restaurant="Mehfil Biryani", food_item="Chicken Dum Biryani", location="Hostel Gate 2", target_time=lunch, route_coords=ROUTE_DEMO, kpt_mins=10.0)
        kot_f0 = eng_f.orders[sched_f["order_id"]].kot_trigger_dt
        await eng_f.inject_traffic_jam(eng_f.orders[imm_f["order_id"]].rider_id, eng_f.riders[eng_f.orders[imm_f["order_id"]].rider_id].route_version, 0, 4.0)
        kot_f1 = eng_f.orders[sched_f["order_id"]].kot_trigger_dt
        results.append(
            EnvironmentScenarioResult(
                scenario="F. Scheduled Lunch Order Recalculation",
                baseline_transit_mins=base_t,
                adjusted_transit_mins=base_t * 4.0,
                eta_before_mins=eng_f.orders[sched_f["order_id"]].live_eta_mins,
                eta_after_mins=eng_f.orders[sched_f["order_id"]].live_eta_mins,
                rerouted=False,
                freshness_violations=0,
                api_requests_consumed=0,
                cache_hits=cache.stats.hits,
                execution_ms=round((time.perf_counter() - t0) * 1000.0, 2),
                notes=f"kot_shifted_earlier_mins={round((kot_f0 - kot_f1).total_seconds() / 60.0, 2)}",
            )
        )

        # Scenario G: Provider Outage Resilience
        t0 = time.perf_counter()
        guard_g = TrafficAPIBudgetGuard(enabled=True)
        tt_g = TomTomTrafficProvider(api_key="invalid", cache=None, budget_guard=guard_g, client=http_fail)
        wp_g = OpenMeteoWeatherProvider(enabled=True, cache=None, client=http_fail)
        env_g = EnvironmentManager(tt_g, wp_g, TrafficCongestionEngine(), TrafficRouteMapper())
        eval_g = await env_g.evaluate_route(ROUTE_DEMO)
        results.append(
            EnvironmentScenarioResult(
                scenario="G. Provider Outage Fallback",
                baseline_transit_mins=base_t,
                adjusted_transit_mins=base_t,
                eta_before_mins=ord_a.live_eta_mins,
                eta_after_mins=ord_a.live_eta_mins,
                rerouted=False,
                freshness_violations=0,
                api_requests_consumed=guard_g.stats.requests_allowed,
                cache_hits=0,
                execution_ms=round((time.perf_counter() - t0) * 1000.0, 2),
                notes=f"safe_fallback_mults={eval_g.segment_multipliers}",
            )
        )
    finally:
        await http_ok.aclose()
        await http_fail.aclose()
        await cache.close()
        if cache_path.exists():
            cache_path.unlink()

    return results


if __name__ == "__main__":  # pragma: no cover
    for r in asyncio.run(run_all_environment_benchmarks()):
        print(
            f"{r.scenario} | base={r.baseline_transit_mins}m adj={r.adjusted_transit_mins}m | "
            f"eta {r.eta_before_mins}->{r.eta_after_mins}m | rerouted={r.rerouted} | "
            f"api={r.api_requests_consumed} hits={r.cache_hits} | {r.execution_ms}ms | {r.notes}"
        )
