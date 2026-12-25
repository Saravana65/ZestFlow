"""Reproducible Phase 4 Rider Allocation Benchmark (ZestFlow 3.0).

Benchmarks FIRST_AVAILABLE, NEAREST_AVAILABLE, GREEDY_MIN_COST, and HUNGARIAN
on identical synthetic scenarios (5x5, 10x10, 25x25, 50x50, 100x100, 250x250,
plus rectangular 50x30 and 30x50) reporting matrix build vs solver latency,
median/P95 ms, total cost, pickup travel mins, Jain's fairness, and peak memory.
"""
from __future__ import annotations

import argparse
import math
import random
import statistics
import tracemalloc

from core.allocation import (
    AllocationOrder,
    AllocationProfileName,
    AllocationRider,
    AllocationStrategy,
    allocate_riders,
)


def _percentile(vals: list[float], p: float) -> float:
    s = sorted(vals)
    return s[min(len(s) - 1, max(0, math.ceil((p / 100.0) * len(s)) - 1))]


def _make_scenario(n_riders: int, n_orders: int, seed: int):
    rng = random.Random(seed)
    riders = [
        AllocationRider(
            rider_id=f"R_{i}",
            lat=17.50 + rng.uniform(-0.04, 0.04),
            lon=78.60 + rng.uniform(-0.04, 0.04),
            current_workload=rng.randint(0, 4),
            max_capacity=2 if i % 4 == 0 else 1,
        )
        for i in range(n_riders)
    ]
    orders = [
        AllocationOrder(
            order_id=f"O_{j}",
            restaurant_lat=17.50 + rng.uniform(-0.04, 0.04),
            restaurant_lon=78.60 + rng.uniform(-0.04, 0.04),
            customer_lat=17.50 + rng.uniform(-0.04, 0.04),
            customer_lon=78.60 + rng.uniform(-0.04, 0.04),
            prep_remaining_mins=rng.uniform(1.0, 10.0),
            deadline_mins=rng.uniform(20.0, 40.0),
            priority=1 if j % 5 else 2,
        )
        for j in range(n_orders)
    ]
    return riders, orders


def run_scenario(n_riders: int, n_orders: int, trials: int = 5) -> None:
    print(f"\n=== Scenario: {n_riders} riders x {n_orders} orders (trials={trials}) ===")
    for strat in AllocationStrategy:
        mat_ms: list[float] = []
        sol_ms: list[float] = []
        tot_costs: list[float] = []
        pickups: list[float] = []
        fairness_vals: list[float] = []
        assigned_cnt = 0

        tracemalloc.start()
        for t in range(trials):
            riders, orders = _make_scenario(n_riders, n_orders, seed=100 + t)
            res = allocate_riders(
                riders, orders, strategy=strat, profile_name=AllocationProfileName.BALANCED
            )
            mat_ms.append(res.matrix_build_ms)
            sol_ms.append(res.solver_ms)
            tot_costs.append(res.total_cost)
            pickups.append(res.total_pickup_travel_mins)
            fairness_vals.append(res.fairness.jains_fairness_index)
            assigned_cnt = len(res.assignments)
        _, peak_mem = tracemalloc.get_traced_memory()
        tracemalloc.stop()

        print(
            f"  {strat.value:18s} | assigned={assigned_cnt:3d} | "
            f"mean_cost={statistics.mean(tot_costs):8.2f} | "
            f"mean_pickup_m={statistics.mean(pickups):7.1f} | "
            f"jains={statistics.mean(fairness_vals):.4f} | "
            f"mat_med={statistics.median(mat_ms):6.2f}ms | "
            f"sol_med={statistics.median(sol_ms):6.2f}ms p95={_percentile(sol_ms, 95):6.2f}ms | "
            f"peak_mem={peak_mem / 1024:.1f}KiB"
        )


def main() -> int:
    parser = argparse.ArgumentParser(description="Run Phase 4 allocation benchmarks.")
    parser.add_argument("--trials", type=int, default=5)
    args = parser.parse_args()
    for nr, no in [(5, 5), (10, 10), (25, 25), (50, 50), (100, 100), (250, 250), (50, 30), (30, 50)]:
        run_scenario(nr, no, trials=args.trials)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
