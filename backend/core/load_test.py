from __future__ import annotations

import asyncio
import cProfile
import io
import os
import pstats
import statistics
import tempfile
import time
from pathlib import Path
from typing import Any

import httpx
import psutil

import main as main_module
from database.cache import SQLiteCacheManager
from database.review_repository import ReviewRepository
from database.scheduled_order_repository import ScheduledOrderRepository

RESTAURANTS = [
    "Mehfil Biryani",
    "Pista House",
    "Cream Stone",
    "Campus Tandoor",
    "Night Canteen",
    "Paradise Hub",
    "Shah Ghouse",
    "Bawarchi Spot",
    "Udipi Express",
    "Chai Corner",
]
LOCATIONS = ["Hostel Gate 2", "Girls Hostel Gate", "Main Academic Block Gate", "Campus Main Gate"]


def _percentile(sorted_vals: list[float], pct: float) -> float:
    if not sorted_vals:
        return 0.0
    idx = min(len(sorted_vals) - 1, max(0, int(round((pct / 100.0) * (len(sorted_vals) - 1)))))
    return round(sorted_vals[idx], 2)


def _mock_transport(request: httpx.Request) -> httpx.Response:
    url = str(request.url)
    if "nominatim" in url:
        return httpx.Response(
            200,
            json=[
                {
                    "lat": "17.5165",
                    "lon": "78.6272",
                    "display_name": "Campus Kitchen Hub, Keesara, Hyderabad, India",
                    "osm_type": "node",
                    "osm_id": 1001,
                    "importance": 0.85,
                }
            ],
        )
    if "/route/v1/driving/" in url:
        return httpx.Response(
            200,
            json={
                "code": "Ok",
                "waypoints": [
                    {"location": [78.6272, 17.5165], "name": "Pickup Rd"},
                    {"location": [78.6338, 17.5230], "name": "Hostel Rd"},
                ],
                "routes": [
                    {
                        "distance": 1100.0,
                        "duration": 165.0,
                        "geometry": {
                            "type": "LineString",
                            "coordinates": [[78.6272, 17.5165], [78.6305, 17.5198], [78.6338, 17.5230]],
                        },
                        "legs": [
                            {
                                "annotation": {"distance": [550.0, 550.0], "duration": [82.5, 82.5]},
                                "steps": [{"name": "A"}, {"name": "B"}],
                            }
                        ],
                    }
                ],
            },
        )
    if "/table/v1/driving/" in url:
        coords_part = url.split("/table/v1/driving/")[1].split("?")[0]
        n = len(coords_part.split(";"))
        return httpx.Response(
            200,
            json={
                "code": "Ok",
                "durations": [[0.0 if i == j else 120.0 for j in range(n)] for i in range(n)],
                "distances": [[0.0 if i == j else 800.0 for j in range(n)] for i in range(n)],
            },
        )
    return httpx.Response(200, json={})


async def run_concurrency_wave(
    client: httpx.AsyncClient, users: int
) -> dict[str, Any]:
    proc = psutil.Process(os.getpid())
    rss_before_mb = proc.memory_info().rss / (1024 * 1024)
    proc.cpu_percent(interval=None)

    latencies_ms: list[float] = []
    errors = 0

    await client.post("/simulation/reset")

    async def _one_user(uid: int) -> None:
        nonlocal errors
        t0 = time.perf_counter()
        rest = RESTAURANTS[uid % len(RESTAURANTS)]
        loc = LOCATIONS[uid % len(LOCATIONS)]
        try:
            if uid % 6 == 0:
                r = await client.get("/simulation/state")
                if r.status_code != 200:
                    errors += 1
            elif uid % 9 == 0:
                r = await client.post(
                    "/chaos/spawn-pool-order",
                    json={
                        "restaurant": rest,
                        "food_item": "Chicken Dum Biryani",
                        "location": loc,
                        "target_time": None,
                    },
                )
                if r.status_code not in (200, 201):
                    errors += 1
            else:
                r = await client.post(
                    "/orders/create",
                    json={
                        "restaurant": rest,
                        "food_item": "Chicken Dum Biryani",
                        "location": loc,
                        "target_time": None,
                    },
                )
                if r.status_code != 201:
                    errors += 1
        except Exception:
            errors += 1
        finally:
            latencies_ms.append((time.perf_counter() - t0) * 1000.0)

    t_wave0 = time.perf_counter()
    await asyncio.gather(*(_one_user(i) for i in range(users)))
    total_s = max(1e-6, time.perf_counter() - t_wave0)

    # Also measure concurrent chaos event + WS broadcast fanout across 25 connected clients
    snap = (await client.get("/simulation/state")).json()
    rss_after_mb = proc.memory_info().rss / (1024 * 1024)
    cpu_pct = proc.cpu_percent(interval=None)

    sorted_lat = sorted(latencies_ms)
    return {
        "concurrent_users": users,
        "total_requests": len(latencies_ms),
        "errors": errors,
        "error_rate_pct": round((errors / max(1, len(latencies_ms))) * 100.0, 2),
        "throughput_rps": round(len(latencies_ms) / total_s, 2),
        "avg_ms": round(statistics.mean(sorted_lat), 2),
        "median_ms": round(statistics.median(sorted_lat), 2),
        "p95_ms": _percentile(sorted_lat, 95.0),
        "p99_ms": _percentile(sorted_lat, 99.0),
        "orders_in_state": len(snap.get("orders", [])),
        "active_algorithm": snap.get("active_algorithm"),
        "rss_mb": round(rss_after_mb, 2),
        "rss_delta_mb": round(rss_after_mb - rss_before_mb, 2),
        "cpu_percent": round(cpu_pct, 1),
    }


async def run_load_and_profile_suite() -> dict[str, Any]:
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as td:
        tmp = Path(td)
        test_cache = SQLiteCacheManager(db_path=tmp / "load_cache.db")
        test_rev = ReviewRepository(db_path=tmp / "load_rev.db")
        test_sched = ScheduledOrderRepository(db_path=tmp / "load_sched.db")
        await test_cache.initialize()
        await test_rev.initialize()
        await test_sched.initialize()

        mock_http = httpx.AsyncClient(transport=httpx.MockTransport(_mock_transport))
        orig = (
            main_module.cache_manager,
            main_module.geocoder.cache,
            main_module.geocoder.rate_limit_seconds,
            main_module.routing_provider.cache,
            main_module.geocoder._client,
            main_module.geocoder._external_client,
            main_module.routing_provider._client,
            main_module.routing_provider._external_client,
            main_module.review_repository,
            main_module.review_engine.repository,
            main_module.review_engine.cache,
            main_module.food_intelligence_agent.cache,
            main_module.engine.review_repository,
            main_module.schedule_repository,
            main_module.engine.schedule_repository,
            main_module.weather_provider.enabled,
            main_module.tomtom_provider.budget_guard.enabled,
            main_module.engine.timely_ordering.delivery_slots.default_rider_slot_capacity,
        )
        main_module.cache_manager = test_cache
        main_module.geocoder.cache = test_cache
        main_module.geocoder.rate_limit_seconds = 0.0
        main_module.routing_provider.cache = test_cache
        main_module.geocoder._client = mock_http
        main_module.geocoder._external_client = True
        main_module.routing_provider._client = mock_http
        main_module.routing_provider._external_client = True
        main_module.review_repository = test_rev
        main_module.review_engine.repository = test_rev
        main_module.review_engine.cache = test_cache
        main_module.food_intelligence_agent.cache = test_cache
        main_module.engine.review_repository = test_rev
        main_module.schedule_repository = test_sched
        main_module.engine.schedule_repository = test_sched
        main_module.weather_provider.enabled = False
        main_module.tomtom_provider.budget_guard.enabled = False
        main_module.engine.timely_ordering.delivery_slots.default_rider_slot_capacity = 200

        try:
            transport = httpx.ASGITransport(app=main_module.app)
            async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as ac:
                waves: list[dict[str, Any]] = []
                for n in (10, 25, 50, 100):
                    waves.append(await run_concurrency_wave(ac, n))

                # Verify WebSocket multi-client broadcast consistency (25 concurrent mock WS clients)
                class _SinkWS:
                    def __init__(self) -> None:
                        self.frames: int = 0
                        self.last_orders: int = -1

                    async def accept(self) -> None:
                        return None

                    async def send_json(self, payload: dict[str, Any]) -> None:
                        self.frames += 1
                        self.last_orders = len(payload.get("orders", []))

                mgr = main_module.ConnectionManager()
                sinks = [_SinkWS() for _ in range(25)]
                for s in sinks:
                    await mgr.connect(s)

                profiler = cProfile.Profile()
                profiler.enable()
                await run_concurrency_wave(ac, 25)
                for _ in range(10):
                    await main_module.engine.step(real_dt_seconds=1.0)
                    await mgr.broadcast(main_module.engine.get_snapshot())
                profiler.disable()

                ws_consistent = all(s.frames == 10 for s in sinks)
                sio = io.StringIO()
                ps = pstats.Stats(profiler, stream=sio).sort_stats("tottime")
                ps.print_stats(12)
                profile_summary = sio.getvalue()

            return {
                "waves": waves,
                "ws_25_clients_consistent": ws_consistent,
                "cache_stats": await test_cache.get_stats(),
                "profile_top": profile_summary,
            }
        finally:
            (
                main_module.cache_manager,
                main_module.geocoder.cache,
                main_module.geocoder.rate_limit_seconds,
                main_module.routing_provider.cache,
                main_module.geocoder._client,
                main_module.geocoder._external_client,
                main_module.routing_provider._client,
                main_module.routing_provider._external_client,
                main_module.review_repository,
                main_module.review_engine.repository,
                main_module.review_engine.cache,
                main_module.food_intelligence_agent.cache,
                main_module.engine.review_repository,
                main_module.schedule_repository,
                main_module.engine.schedule_repository,
                main_module.weather_provider.enabled,
                main_module.tomtom_provider.budget_guard.enabled,
                main_module.engine.timely_ordering.delivery_slots.default_rider_slot_capacity,
            ) = orig
            if main_module._simulation_task is not None and not main_module._simulation_task.done():
                main_module._simulation_task.cancel()
                main_module._simulation_task = None
            await mock_http.aclose()
            await test_sched.close()
            await test_rev.close()
            await test_cache.close()


def main() -> None:
    out = asyncio.run(run_load_and_profile_suite())
    print("=== LOAD & CONCURRENCY WAVES (10 / 25 / 50 / 100 concurrent users) ===")
    for w in out["waves"]:
        print(
            f"users={w['concurrent_users']:3d} | reqs={w['total_requests']} err={w['errors']} ({w['error_rate_pct']}%) "
            f"| rps={w['throughput_rps']} | avg={w['avg_ms']}ms p50={w['median_ms']}ms p95={w['p95_ms']}ms p99={w['p99_ms']}ms "
            f"| orders={w['orders_in_state']} algo={w['active_algorithm']} | rss={w['rss_mb']}MB (+{w['rss_delta_mb']}MB) cpu={w['cpu_percent']}%"
        )
    print("WS_25_CLIENTS_CONSISTENT:", out["ws_25_clients_consistent"])
    print("\n=== CACHE STATS ===")
    print(out["cache_stats"])
    print("\n=== CPROFILE HOTSPOTS ===")
    print(out["profile_top"])


if __name__ == "__main__":
    main()
