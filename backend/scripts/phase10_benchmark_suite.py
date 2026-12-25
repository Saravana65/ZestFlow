"""Phase 10 Unified Performance Engineering & Scalability Benchmark Suite."""
from __future__ import annotations

import argparse
import asyncio
import cProfile
from dataclasses import asdict
from datetime import datetime, timezone
import io
import json
import math
import os
from pathlib import Path
import platform
import pstats
import random
import statistics
import subprocess
import sys
import time
import tracemalloc
from typing import Any

import numpy as np

from core.advanced_routing import (
    ALTIndex,
    RoutingObjective,
    alt_astar,
    bidirectional_astar,
    bidirectional_dijkstra,
    make_edge_cost_fn,
    yens_k_shortest_paths,
)
from core.allocation import hungarian_solve
from core.batching_vrp import BatchOrder, BatchRider, BatchingStrategy, optimize_batches
from core.des_simulator import DiscreteEventSimulator, DispatchStrategy, ScenarioConfig
from core.graph import GraphNode
from core.graph_search import a_star, dijkstra, greedy_best_first_search
from core.ml_dataset import ALL_FEATURES, generate_synthetic_delivery_dataset
from core.ml_inference import ETAPredictionMode, ml_inference_service
from core.road_network import RoadNetworkGraph


def _pct(vals: list[float], p: float) -> float:
    if not vals:
        return 0.0
    s = sorted(vals)
    return float(s[min(len(s) - 1, max(0, math.ceil((p / 100.0) * len(s)) - 1))])


def _stats(vals: list[float]) -> dict[str, float]:
    if not vals:
        return {"min": 0.0, "mean": 0.0, "median": 0.0, "std": 0.0, "p95": 0.0, "p99": 0.0, "max": 0.0}
    return {
        "min": round(min(vals), 3),
        "mean": round(statistics.mean(vals), 3),
        "median": round(statistics.median(vals), 3),
        "std": round(statistics.stdev(vals), 3) if len(vals) > 1 else 0.0,
        "p95": round(_pct(vals, 95), 3),
        "p99": round(_pct(vals, 99), 3),
        "max": round(max(vals), 3),
    }


def collect_env_metadata() -> dict[str, Any]:
    git_sha = "unknown"
    try:
        git_sha = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
    except Exception:
        pass
    return {
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "git_sha": git_sha,
        "python": sys.version.split()[0],
        "platform": platform.platform(),
        "cpu_count": os.cpu_count(),
    }


def build_grid_graph(n_nodes: int) -> tuple[RoadNetworkGraph, str, str]:
    side = max(2, int(math.sqrt(n_nodes)))
    g = RoadNetworkGraph(graph_version=f"bench_grid_{n_nodes}")
    rng = random.Random(42 + n_nodes)
    for r in range(side):
        for c in range(side):
            nid = f"N_{r}_{c}"
            g.add_node(nid, 17.50 + r * 0.001, 78.60 + c * 0.001)
    for r in range(side):
        for c in range(side):
            u = f"N_{r}_{c}"
            for dr, dc in ((0, 1), (1, 0), (0, -1), (-1, 0)):
                nr, nc = r + dr, c + dc
                if 0 <= nr < side and 0 <= nc < side:
                    v = f"N_{nr}_{nc}"
                    dist = 110.0 + rng.uniform(0.0, 40.0)
                    g.add_road_edge(u, v, dist, one_way=True)
    return g, "N_0_0", f"N_{side - 1}_{side - 1}"


def run_routing_benchmarks() -> list[dict[str, Any]]:
    rows = []
    for n_nodes in (100, 1000, 10000, 50000):
        g, src, dst = build_grid_graph(n_nodes)
        t_alt0 = time.perf_counter()
        alt = ALTIndex(g, num_landmarks=4, cost_fn=make_edge_cost_fn(RoutingObjective.SHORTEST_DISTANCE)) if n_nodes <= 10000 else None
        alt_prep_ms = round((time.perf_counter() - t_alt0) * 1000.0, 2)

        ref_res = bidirectional_dijkstra(g, src, dst, objective=RoutingObjective.SHORTEST_DISTANCE)
        ref_dist = ref_res.total_distance_meters if ref_res.found else 0.0

        algos = [
            ("dijkstra", lambda: dijkstra(g, src, dst)),
            ("astar", lambda: a_star(g, src, dst)),
            ("gbfs", lambda: greedy_best_first_search(g, src, dst)),
            ("bidir_dijkstra", lambda: bidirectional_dijkstra(g, src, dst, objective=RoutingObjective.SHORTEST_DISTANCE)),
            ("bidir_astar", lambda: bidirectional_astar(g, src, dst, objective=RoutingObjective.SHORTEST_DISTANCE)),
        ]
        if alt is not None:
            algos.append(("alt", lambda: alt_astar(g, src, dst, alt_index=alt, objective=RoutingObjective.SHORTEST_DISTANCE)))
        if n_nodes <= 1000:
            algos.append(("yens_k3", lambda: yens_k_shortest_paths(g, src, dst, k=3, objective=RoutingObjective.SHORTEST_DISTANCE)))

        for name, fn in algos:
            tracemalloc.start()
            t0 = time.perf_counter()
            out = fn()
            ms = round((time.perf_counter() - t0) * 1000.0, 3)
            _, peak = tracemalloc.get_traced_memory()
            tracemalloc.stop()
            res = out[0] if isinstance(out, list) and out else out
            dist = getattr(res, "total_distance_meters", getattr(res, "total_distance_m", 0.0))
            exp = getattr(res, "nodes_expanded", 0)
            gap = round(((dist - ref_dist) / ref_dist) * 100.0, 3) if ref_dist > 0 and dist > 0 else 0.0
            rows.append({
                "nodes": len(g.nodes),
                "algorithm": name,
                "search_ms": ms,
                "prep_ms": alt_prep_ms if name == "alt" else 0.0,
                "nodes_expanded": exp,
                "distance_m": round(dist, 2),
                "optimality_gap_pct": gap,
                "peak_memory_kib": round(peak / 1024.0, 2),
            })
    return rows


def run_allocation_benchmarks() -> list[dict[str, Any]]:
    from scipy.optimize import linear_sum_assignment

    rng = random.Random(77)
    rows = []
    for n_r, n_o in [(10, 10), (50, 50), (100, 100), (250, 250), (500, 500), (100, 50), (50, 100), (500, 250)]:
        t_mat0 = time.perf_counter()
        mat = [[rng.uniform(1.0, 50.0) for _ in range(n_o)] for _ in range(n_r)]
        mat_ms = round((time.perf_counter() - t_mat0) * 1000.0, 3)

        if max(n_r, n_o) <= 250:
            tracemalloc.start()
            t0 = time.perf_counter()
            pairs = hungarian_solve(mat)
            py_ms = round((time.perf_counter() - t0) * 1000.0, 3)
            _, peak = tracemalloc.get_traced_memory()
            tracemalloc.stop()
            rows.append({"shape": f"{n_r}x{n_o}", "solver": "educational_hungarian", "matrix_ms": mat_ms, "solver_ms": py_ms, "assigned": len(pairs), "peak_memory_kib": round(peak / 1024.0, 2)})

        np_mat = np.array(mat)
        tracemalloc.start()
        t1 = time.perf_counter()
        ri, ci = linear_sum_assignment(np_mat)
        sc_ms = round((time.perf_counter() - t1) * 1000.0, 3)
        _, peak2 = tracemalloc.get_traced_memory()
        tracemalloc.stop()
        rows.append({"shape": f"{n_r}x{n_o}", "solver": "scipy_linear_sum_assignment", "matrix_ms": mat_ms, "solver_ms": sc_ms, "assigned": len(ri), "peak_memory_kib": round(peak2 / 1024.0, 2)})
    return rows


def run_vrp_benchmarks() -> list[dict[str, Any]]:
    rows = []
    for n_orders, n_riders in [(25, 5), (100, 20), (250, 50)]:
        rng = random.Random(88 + n_orders)
        riders = [BatchRider(f"R_{i}", 17.515 + rng.uniform(-0.01, 0.01), 78.625 + rng.uniform(-0.01, 0.01), 3) for i in range(n_riders)]
        orders = [
            BatchOrder(f"O_{j}", 17.516 + rng.uniform(-0.005, 0.005), 78.627 + rng.uniform(-0.005, 0.005), 17.520 + rng.uniform(-0.015, 0.015), 78.630 + rng.uniform(-0.015, 0.015), prep_ready_mins=rng.uniform(1.0, 5.0), deadline_mins=45.0)
            for j in range(n_orders)
        ]
        for strat, budget in [
            (BatchingStrategy.INDEPENDENT, 0.25),
            (BatchingStrategy.GREEDY_BATCHING, 0.25),
            (BatchingStrategy.OR_TOOLS_VRP, 0.25),
            (BatchingStrategy.OR_TOOLS_VRP, 1.0),
            (BatchingStrategy.HYBRID_DBSCAN_VRP, 0.5),
        ]:
            t0 = time.perf_counter()
            res = optimize_batches(riders, orders, strategy=strat, time_limit_seconds=budget)
            ms = round((time.perf_counter() - t0) * 1000.0, 2)
            rows.append({
                "orders": n_orders,
                "riders": n_riders,
                "strategy": strat.value,
                "budget_s": budget,
                "assigned": sum(len(rt.order_ids) for rt in res.routes),
                "unassigned": len(res.unassigned_order_ids),
                "routes": len(res.routes),
                "distance_m": round(sum(rt.total_distance_meters for rt in res.routes), 1),
                "solver_ms": ms,
            })
    return rows


def run_fleet_scaling_benchmarks() -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    workloads = [
        ("small_100", 100, 10, 5, 1.7, 60.0, DispatchStrategy.STRATEGY_G_ADAPTIVE),
        ("medium_500", 500, 50, 15, 5.6, 90.0, DispatchStrategy.STRATEGY_G_ADAPTIVE),
        ("large_1000", 1000, 100, 25, 8.5, 120.0, DispatchStrategy.STRATEGY_C_HUNGARIAN),
        ("very_large_5000", 5000, 250, 50, 28.0, 180.0, DispatchStrategy.STRATEGY_C_HUNGARIAN),
        ("stress_10000", 10000, 500, 100, 56.0, 180.0, DispatchStrategy.BASELINE_B_NEAREST),
    ]
    rows = []
    profile_top = []
    for label, target_ord, n_r, n_rest, arr_rate, dur, strat in workloads:
        cfg = ScenarioConfig(
            scenario_id=label,
            name=label,
            description=f"Phase 10 scaling ({target_ord} target orders)",
            seed=700,
            duration_mins=dur,
            n_restaurants=n_rest,
            n_riders=n_r,
            arrival_rate_per_min=arr_rate,
            peak_multiplier=1.0,
            dispatch_interval_mins=3.0 if target_ord >= 1000 else 2.0,
        )
        sim = DiscreteEventSimulator(cfg, strategy=strat, record_events=False)
        if label == "medium_500":
            pr = cProfile.Profile()
            pr.enable()
            m = sim.run()
            pr.disable()
            s = io.StringIO()
            ps = pstats.Stats(pr, stream=s).sort_stats("cumtime")
            ps.print_stats(12)
            profile_top = [{"line": ln.strip()} for ln in s.getvalue().splitlines() if ln.strip()][:16]
        else:
            m = sim.run()
        rows.append(m)
    return rows, profile_top


def run_stress_scenarios() -> list[dict[str, Any]]:
    scenarios = [
        ("normal_weekday", 101, 0.7, 1.2, 12, 6, 1.15, 1.0, 0.05, 0.03, 0.25),
        ("lunch_surge", 102, 1.3, 1.6, 14, 6, 1.35, 1.0, 0.10, 0.03, 0.25),
        ("dinner_surge", 103, 1.4, 1.7, 16, 8, 1.40, 1.0, 0.12, 0.04, 0.30),
        ("severe_rider_shortage", 104, 1.0, 1.3, 6, 6, 1.20, 1.0, 0.08, 0.03, 0.25),
        ("prep_delays", 105, 0.7, 1.2, 12, 5, 1.15, 1.0, 0.35, 0.03, 0.25),
        ("traffic_congestion", 106, 0.7, 1.2, 12, 6, 1.85, 1.0, 0.08, 0.03, 0.25),
        ("road_closures", 107, 0.7, 1.2, 12, 6, 1.40, 1.45, 0.08, 0.03, 0.25),
        ("high_cancellations", 108, 0.8, 1.2, 12, 6, 1.15, 1.0, 0.08, 0.20, 0.25),
        ("quality_sensitive", 109, 0.75, 1.2, 14, 6, 1.15, 1.0, 0.08, 0.03, 0.70),
        ("combined_disruption", 110, 1.2, 1.5, 8, 6, 1.65, 1.35, 0.25, 0.10, 0.50),
    ]
    rows = []
    for name, seed, arr, peak, nr, nrest, traf, detour, kdel, canc, qshare in scenarios:
        cfg = ScenarioConfig(
            scenario_id=name, name=name, description=name, seed=seed, duration_mins=90.0,
            n_restaurants=nrest, n_riders=nr, arrival_rate_per_min=arr, peak_multiplier=peak,
            traffic_multiplier=traf, road_closure_detour_factor=detour, kitchen_delay_prob=kdel,
            cancellation_prob=canc, quality_sensitive_share=qshare,
        )
        for strat in (DispatchStrategy.BASELINE_B_NEAREST, DispatchStrategy.STRATEGY_G_ADAPTIVE):
            m = DiscreteEventSimulator(cfg, strategy=strat, record_events=False).run()
            rows.append(m)
    return rows


def run_ml_benchmarks() -> dict[str, Any]:
    ml_inference_service.load(force=True)
    df, _ = generate_synthetic_delivery_dataset(n_records=5000, seed=99)
    dicts = df[ALL_FEATURES].to_dict(orient="records")
    batch_rows = []
    for bsz in (1, 10, 100, 1000, 5000):
        lats = []
        tracemalloc.start()
        for _ in range(3):
            t0 = time.perf_counter()
            ml_inference_service.predict_batch(dicts[:bsz], mode=ETAPredictionMode.AUTO)
            lats.append((time.perf_counter() - t0) * 1000.0)
        _, peak = tracemalloc.get_traced_memory()
        tracemalloc.stop()
        st = _stats(lats)
        batch_rows.append({"batch_size": bsz, **st, "throughput_per_sec": round(bsz / max(0.001, st["median"] / 1000.0), 1), "peak_memory_kib": round(peak / 1024.0, 2)})

    ablation_rows = []
    for sc_name, nr, traf, kdel, qshare in [
        ("rider_shortage", 7, 1.2, 0.08, 0.25),
        ("traffic_disruption", 12, 1.85, 0.08, 0.25),
        ("kitchen_delays", 12, 1.15, 0.35, 0.25),
        ("quality_sensitive", 14, 1.15, 0.08, 0.65),
    ]:
        cfg = ScenarioConfig(scenario_id=sc_name, name=sc_name, description=sc_name, seed=404, duration_mins=90.0, n_restaurants=6, n_riders=nr, arrival_rate_per_min=0.85, traffic_multiplier=traf, kitchen_delay_prob=kdel, quality_sensitive_share=qshare)
        for label, mode in [("ML_DISABLED", None), ("RULE_BASED", ETAPredictionMode.RULE_BASED), ("XGBOOST", ETAPredictionMode.XGBOOST)]:
            m = DiscreteEventSimulator(cfg, strategy=DispatchStrategy.STRATEGY_G_ADAPTIVE, record_events=False, ml_mode=mode).run()
            ablation_rows.append({"scenario": sc_name, "ml_mode": label, "comp_elig": m["completion_rate_eligible"], "mean_deliv_m": m["mean_delivery_mins"], "on_time": m["on_time_rate"], "quality": m["mean_delivery_quality"], "ml_ms": m["ml_inference_ms"]})
    return {"batch_latency": batch_rows, "ablation": ablation_rows}


async def run_postgres_benchmarks() -> dict[str, Any]:
    pg_url = os.getenv("TEST_DATABASE_URL") or os.getenv("DATABASE_URL")
    if not pg_url or not pg_url.startswith("postgresql"):
        return {"skipped": True, "reason": "No PostgreSQL URL"}
    from database.pg_engine import PostgresEngineManager
    from database.postgres_config import DatabaseSettings
    from sqlalchemy import text

    settings = DatabaseSettings(
        backend="postgresql", database_url=pg_url, test_database_url=pg_url,
        pool_size=10, max_overflow=10, pool_timeout_seconds=10.0, pool_recycle_seconds=300,
        connect_timeout_seconds=5.0, echo_sql=False, postgis_enabled=True,
    )
    mgr = PostgresEngineManager(settings)
    results: dict[str, Any] = {"spatial_scales": [], "explain_plans": {}}
    try:
        async with mgr.engine.begin() as conn:
            await conn.execute(text("DROP TABLE IF EXISTS bench_spatial_p10"))
            await conn.execute(text("CREATE TABLE bench_spatial_p10 (id SERIAL PRIMARY KEY, geog geography(Point, 4326) NOT NULL)"))
            for n_pts in (1000, 10000, 100000):
                await conn.execute(text("TRUNCATE bench_spatial_p10"))
                await conn.execute(
                    text(
                        "INSERT INTO bench_spatial_p10 (geog) "
                        "SELECT ST_SetSRID(ST_MakePoint(78.60 + (i % 500) * 0.0002, 17.50 + (i / 500) * 0.0002), 4326)::geography "
                        "FROM generate_series(1, :n) AS i"
                    ),
                    {"n": n_pts},
                )
                await conn.execute(text("DROP INDEX IF EXISTS ix_bench_spatial_p10_geog"))
                t0 = time.perf_counter()
                plan_no = [r[0] for r in (await conn.execute(text("EXPLAIN (ANALYZE, BUFFERS) SELECT id FROM bench_spatial_p10 WHERE ST_DWithin(geog, ST_SetSRID(ST_MakePoint(78.625, 17.515), 4326)::geography, 1200)"))).fetchall()]
                no_idx_ms = round((time.perf_counter() - t0) * 1000.0, 3)

                t_idx0 = time.perf_counter()
                await conn.execute(text("CREATE INDEX ix_bench_spatial_p10_geog ON bench_spatial_p10 USING GIST (geog)"))
                await conn.execute(text("ANALYZE bench_spatial_p10"))
                idx_build_ms = round((time.perf_counter() - t_idx0) * 1000.0, 2)

                t1 = time.perf_counter()
                plan_idx = [r[0] for r in (await conn.execute(text("EXPLAIN (ANALYZE, BUFFERS) SELECT id FROM bench_spatial_p10 WHERE ST_DWithin(geog, ST_SetSRID(ST_MakePoint(78.625, 17.515), 4326)::geography, 1200)"))).fetchall()]
                with_idx_ms = round((time.perf_counter() - t1) * 1000.0, 3)
                results["spatial_scales"].append({"rows": n_pts, "seq_ms": no_idx_ms, "gist_ms": with_idx_ms, "index_build_ms": idx_build_ms})
                if n_pts == 100000:
                    results["explain_plans"]["100k_no_index"] = plan_no
                    results["explain_plans"]["100k_gist_index"] = plan_idx
            await conn.execute(text("DROP TABLE IF EXISTS bench_spatial_p10"))
    finally:
        await mgr.dispose()
    return results


async def run_api_and_ws_load(base_url: str) -> dict[str, Any]:
    import httpx
    import websockets

    api_rows = []
    async with httpx.AsyncClient(base_url=base_url, timeout=15.0) as client:
        for conc in (1, 10, 25, 50, 100):
            lats: list[float] = []
            errs = 0
            async def _hit(idx: int) -> None:
                nonlocal errs
                ep = "/health" if idx % 3 == 0 else ("/des/health" if idx % 3 == 1 else "/quality/profiles")
                t0 = time.perf_counter()
                try:
                    r = await client.get(ep)
                    if r.status_code >= 400:
                        errs += 1
                except Exception:
                    errs += 1
                lats.append((time.perf_counter() - t0) * 1000.0)

            t_all0 = time.perf_counter()
            total_reqs = max(20, conc * 3)
            sem = asyncio.Semaphore(conc)
            async def _bounded(i: int) -> None:
                async with sem:
                    await _hit(i)
            await asyncio.gather(*(_bounded(i) for i in range(total_reqs)))
            dur_s = max(0.001, time.perf_counter() - t_all0)
            st = _stats(lats)
            api_rows.append({"concurrency": conc, "requests": total_reqs, "rps": round(total_reqs / dur_s, 1), "errors": errs, **st})

    ws_url = base_url.replace("http://", "ws://") + "/ws/simulation"
    ws_rows = []
    for n_ws in (10, 25, 50, 100):
        conns = []
        t0 = time.perf_counter()
        ok = 0
        for _ in range(n_ws):
            try:
                c = await websockets.connect(ws_url, open_timeout=5.0)
                conns.append(c)
                ok += 1
            except Exception:
                pass
        conn_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        for c in conns:
            await c.close()
        ws_rows.append({"target_clients": n_ws, "connected": ok, "connect_total_ms": conn_ms})
    return {"api_load": api_rows, "ws_scalability": ws_rows}


def main() -> int:
    parser = argparse.ArgumentParser(description="Run Phase 10 unified benchmark suite.")
    parser.add_argument("--out-dir", type=str, default="../docs/zestflow3/phase10/results")
    parser.add_argument("--live-url", type=str, default="")
    args = parser.parse_args()

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    summary: dict[str, Any] = {"metadata": collect_env_metadata()}
    print("1/6 Running routing benchmarks...")
    summary["routing"] = run_routing_benchmarks()
    print("2/6 Running allocation benchmarks...")
    summary["allocation"] = run_allocation_benchmarks()
    print("3/6 Running VRP benchmarks...")
    summary["vrp"] = run_vrp_benchmarks()
    print("4/6 Running fleet scaling + cProfile...")
    fleet, prof = run_fleet_scaling_benchmarks()
    summary["fleet_scaling"] = fleet
    summary["cprofile_medium_500"] = prof
    print("5/6 Running 10 operational stress scenarios...")
    summary["stress_scenarios"] = run_stress_scenarios()
    print("6/6 Running ML & PostgreSQL benchmarks...")
    summary["ml"] = run_ml_benchmarks()
    summary["postgresql"] = asyncio.run(run_postgres_benchmarks())
    if args.live_url:
        print("7/7 Running API load & WebSocket scalability against", args.live_url)
        summary["api_and_ws"] = asyncio.run(run_api_and_ws_load(args.live_url))

    out_file = out_dir / "phase10_summary.json"
    out_file.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print("Saved Phase 10 summary to", out_file)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
