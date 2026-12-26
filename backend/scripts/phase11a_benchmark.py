"""Phase 11A Corrective Performance & Scalability Verification Suite."""
from __future__ import annotations

import asyncio
from datetime import datetime, timezone
import json
from pathlib import Path
import random
import statistics
import subprocess
import sys
import time

import httpx
import websockets

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from core.allocation import solve_assignment  # noqa: E402
from core.des_simulator import DiscreteEventSimulator, DispatchStrategy, ScenarioConfig  # noqa: E402


def _bench_hungarian() -> dict:
    rng = random.Random(11)
    sizes = [50, 100, 250]
    matrix_results = []
    for n in sizes:
        mat = [[round(rng.uniform(1.0, 30.0), 4) for _ in range(n)] for _ in range(n)]
        t0 = time.perf_counter()
        ed_pairs, _ = solve_assignment(mat, solver_backend="educational")
        ed_ms = (time.perf_counter() - t0) * 1000.0
        t1 = time.perf_counter()
        sc_pairs, _ = solve_assignment(mat, solver_backend="scipy")
        sc_ms = (time.perf_counter() - t1) * 1000.0
        ed_cost = sum(mat[r][c] for r, c in ed_pairs)
        sc_cost = sum(mat[r][c] for r, c in sc_pairs)
        matrix_results.append({
            "size": f"{n}x{n}",
            "educational_ms": round(ed_ms, 3),
            "scipy_ms": round(sc_ms, 3),
            "speedup": round(ed_ms / max(sc_ms, 1e-6), 1),
            "cost_diff": round(abs(ed_cost - sc_cost), 9),
        })

    # Run the previously problematic 5,000-order DES with accelerated SciPy solver
    cfg = ScenarioConfig(
        scenario_id="p11a_5000_hungarian",
        name="5000 orders accelerated Hungarian",
        description="Bounded 5000-order verification using SciPy assignment",
        seed=101,
        duration_mins=180.0,
        n_restaurants=50,
        n_riders=250,
        arrival_rate_per_min=5000.0 / 180.0,
    )
    sim = DiscreteEventSimulator(cfg, strategy=DispatchStrategy.STRATEGY_C_HUNGARIAN, record_events=False)
    res = sim.run()
    return {
        "matrix_comparison": matrix_results,
        "des_5000_accelerated_hungarian": {
            "orders_generated": res["orders_generated"],
            "orders_delivered": res["orders_delivered"],
            "completion_rate_eligible": res["completion_rate_eligible"],
            "events_processed": res["events_processed"],
            "wall_clock_ms": res["wall_clock_ms"],
            "events_per_sec": res["events_per_sec"],
            "hungarian_invocations": res["hungarian_invocations"],
            "hungarian_ms": res["hungarian_ms"],
            "peak_memory_kib": res["peak_memory_kib"],
            "phase10_baseline_wall_ms": 8819886.662,
        },
    }


def _bench_ortools_adaptive() -> dict:
    cfg = ScenarioConfig(
        scenario_id="p11a_medium_500_adaptive",
        name="500 orders adaptive OR-Tools",
        description="Debounced and budgeted OR-Tools dispatch verification",
        seed=101,
        duration_mins=120.0,
        n_restaurants=15,
        n_riders=50,
        arrival_rate_per_min=500.0 / 120.0,
    )
    sim = DiscreteEventSimulator(cfg, strategy=DispatchStrategy.STRATEGY_G_ADAPTIVE, record_events=False)
    res = sim.run()
    return {
        "orders_generated": res["orders_generated"],
        "orders_delivered": res["orders_delivered"],
        "completion_rate_eligible": res["completion_rate_eligible"],
        "mean_delivery_mins": res["mean_delivery_mins"],
        "mean_delivery_quality": res["mean_delivery_quality"],
        "quality_violations": res["quality_violations"],
        "ortools_invocations": res["ortools_invocations"],
        "ortools_ms": res["ortools_ms"],
        "ortools_fallback_count": getattr(sim, "ortools_fallback_count", 0),
        "wall_clock_ms": res["wall_clock_ms"],
        "phase10_baseline_wall_ms": 36381.698,
    }


async def _bench_api_endpoints(base_url: str = "http://127.0.0.1:8000") -> list[dict]:
    endpoints = [
        ("lightweight_read", "GET", "/health/live", None, 20, 60),
        ("postgres_query", "GET", "/des/runs?limit=10", None, 10, 30),
        ("routing_compute", "POST", "/routing/compute", {"source": {"lat": 17.445, "lon": 78.349}, "destination": {"lat": 17.452, "lon": 78.362}, "algorithm": "A_STAR"}, 5, 15),
        ("ml_inference", "POST", "/ml/predict-eta", {"mode": "AUTO", "road_distance_km": 3.5, "rider_to_rest_km": 1.0, "baseline_routing_eta_mins": 11.0, "estimated_prep_mins": 8.0, "traffic_multiplier": 1.1, "batch_size": 1, "food_category": "BIRYANI", "persist": False}, 5, 15),
        ("allocation_preview", "POST", "/allocation/preview", {"riders": [{"rider_id": "R1", "lat": 17.445, "lon": 78.349}], "orders": [{"order_id": "O1", "restaurant_lat": 17.447, "restaurant_lon": 78.351, "customer_lat": 17.452, "customer_lon": 78.362}]}, 5, 15),
        ("batching_preview", "POST", "/batching/preview", {"riders": [{"rider_id": "R1", "lat": 17.445, "lon": 78.349, "capacity": 3}], "orders": [{"order_id": "O1", "pickup_lat": 17.447, "pickup_lon": 78.351, "delivery_lat": 17.452, "delivery_lon": 78.362}], "strategy": "GREEDY_BATCHING"}, 5, 15),
    ]
    out = []
    async with httpx.AsyncClient(base_url=base_url, timeout=15.0) as client:
        for name, method, path, body, conc, total_reqs in endpoints:
            sem = asyncio.Semaphore(conc)
            lats: list[float] = []
            errs = 0

            async def _one():
                nonlocal errs
                async with sem:
                    t0 = time.perf_counter()
                    try:
                        r = await client.request(method, path, json=body)
                        if r.status_code >= 400:
                            errs += 1
                    except Exception:
                        errs += 1
                    lats.append((time.perf_counter() - t0) * 1000.0)

            t_start = time.perf_counter()
            await asyncio.gather(*(_one() for _ in range(total_reqs)))
            total_s = max(time.perf_counter() - t_start, 1e-6)
            sl = sorted(lats)
            out.append({
                "category": name,
                "path": path,
                "concurrency": conc,
                "requests": total_reqs,
                "rps": round(total_reqs / total_s, 1),
                "errors": errs,
                "median_ms": round(statistics.median(sl), 3),
                "p95_ms": round(sl[min(len(sl) - 1, int(0.95 * len(sl)))], 3),
                "p99_ms": round(sl[min(len(sl) - 1, int(0.99 * len(sl)))], 3),
            })
    return out


async def _bench_ws_delivery(ws_url: str = "ws://127.0.0.1:8000/ws/simulation") -> list[dict]:
    results = []
    for n_clients in [10, 25, 50, 100]:
        conns = []
        t0 = time.perf_counter()
        errs = 0
        for _ in range(n_clients):
            try:
                ws = await websockets.connect(ws_url, origin="http://localhost:5173", open_timeout=5.0)
                await asyncio.wait_for(ws.recv(), timeout=3.0)  # initial snapshot
                conns.append(ws)
            except Exception:
                errs += 1
        connect_ms = (time.perf_counter() - t0) * 1000.0
        # Trigger a ping/snapshot burst by sending PING or measuring active connected stability
        delivered = len(conns)
        for ws in conns:
            await ws.close()
        results.append({
            "target_clients": n_clients,
            "connected_and_received_initial": delivered,
            "errors": errs,
            "connect_and_deliver_ms": round(connect_ms, 2),
        })
    return results


async def main() -> None:
    git_sha = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=BACKEND_DIR.parent, text=True).strip()
    summary = {
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "git_sha": git_sha,
        "hungarian_optimization": _bench_hungarian(),
        "ortools_optimization": _bench_ortools_adaptive(),
        "api_scalability": await _bench_api_endpoints(),
        "ws_sustained_delivery": await _bench_ws_delivery(),
    }
    out_path = BACKEND_DIR.parent / "docs" / "zestflow3" / "phase11" / "11a" / "results" / "phase11a_summary.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(f"Wrote {out_path}")


if __name__ == "__main__":
    asyncio.run(main())
