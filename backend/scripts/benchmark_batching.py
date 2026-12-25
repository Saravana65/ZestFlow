"""Reproducible Phase 5 Multi-Order Batching & OR-Tools VRP Benchmark."""
from __future__ import annotations

import argparse
import math
import random
import statistics
import tracemalloc

from core.batching_vrp import BatchOrder, BatchRider, BatchingStrategy, optimize_batches


def _percentile(vals: list[float], p: float) -> float:
    s = sorted(vals)
    return s[min(len(s) - 1, max(0, math.ceil((p / 100.0) * len(s)) - 1))]


def _make_workload(n_orders: int, n_riders: int, seed: int):
    rng = random.Random(seed)
    riders = [
        BatchRider(
            rider_id=f"R_{i}",
            lat=17.515 + rng.uniform(-0.015, 0.015),
            lon=78.625 + rng.uniform(-0.015, 0.015),
            vehicle_capacity=3,
        )
        for i in range(n_riders)
    ]
    # 4 restaurant hubs to create realistic campus multi-order clustering
    hubs = [(17.5165, 78.6272), (17.5080, 78.6180), (17.5120, 78.6215), (17.5200, 78.6230)]
    orders = []
    for j in range(n_orders):
        hl, hlon = hubs[j % len(hubs)]
        orders.append(
            BatchOrder(
                order_id=f"O_{j}",
                pickup_lat=hl + rng.uniform(-0.001, 0.001),
                pickup_lon=hlon + rng.uniform(-0.001, 0.001),
                delivery_lat=17.520 + rng.uniform(-0.012, 0.012),
                delivery_lon=78.630 + rng.uniform(-0.012, 0.012),
                prep_ready_mins=rng.uniform(1.0, 6.0),
                deadline_mins=45.0,
            )
        )
    return riders, orders


def run_workload(n_orders: int, n_riders: int, trials: int = 3) -> None:
    print(f"\n=== Workload: {n_orders} orders / {n_riders} riders (trials={trials}) ===")
    for strat in (
        BatchingStrategy.INDEPENDENT,
        BatchingStrategy.GREEDY_BATCHING,
        BatchingStrategy.OR_TOOLS_VRP,
        BatchingStrategy.HYBRID_DBSCAN_VRP,
    ):
        dists, durs, assigned, routes_cnt, avg_opr, tots = [], [], [], [], [], []
        tracemalloc.start()
        for t in range(trials):
            riders, orders = _make_workload(n_orders, n_riders, seed=200 + t)
            res = optimize_batches(riders, orders, strategy=strat, time_limit_seconds=1.5)
            dists.append(res.total_distance_meters)
            durs.append(res.total_duration_mins)
            assigned.append(res.assigned_order_count)
            routes_cnt.append(res.route_count)
            avg_opr.append(res.avg_orders_per_route)
            tots.append(res.total_ms)
        _, peak_mem = tracemalloc.get_traced_memory()
        tracemalloc.stop()
        print(
            f"  {strat.value:18s} | assigned={statistics.mean(assigned):5.1f}/{n_orders} | "
            f"routes={statistics.mean(routes_cnt):4.1f} | avg_ord/rt={statistics.mean(avg_opr):4.2f} | "
            f"dist={statistics.mean(dists):8.1f}m | dur={statistics.mean(durs):6.1f}m | "
            f"med={statistics.median(tots):6.1f}ms p95={_percentile(tots, 95):6.1f}ms | "
            f"peak_mem={peak_mem / 1024:.1f}KiB"
        )


def main() -> int:
    parser = argparse.ArgumentParser(description="Run Phase 5 batching benchmarks.")
    parser.add_argument("--trials", type=int, default=3)
    args = parser.parse_args()
    for no, nr in [(10, 3), (25, 5), (50, 10), (100, 20)]:
        run_workload(no, nr, trials=args.trials)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
