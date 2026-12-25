"""Reproducible Phase 6 Quality-Aware Multi-Objective Benchmark & SciPy Comparison."""
from __future__ import annotations

import argparse
import math
import random
import statistics
import time
import tracemalloc

from core.allocation import hungarian_solve
from core.batching_vrp import BatchOrder, BatchRider
from core.freshness_engine import MultiObjectiveProfile, optimize_batches_quality_aware


def _percentile(vals: list[float], p: float) -> float:
    s = sorted(vals)
    return s[min(len(s) - 1, max(0, math.ceil((p / 100.0) * len(s)) - 1))]


def benchmark_scipy_vs_educational() -> None:
    from scipy.optimize import linear_sum_assignment

    rng = random.Random(42)
    print("\n=== Hungarian Solver Comparison (Educational Python vs SciPy C++) ===")
    for n in (50, 100, 250):
        mat = [[rng.uniform(1.0, 50.0) for _ in range(n)] for _ in range(n)]
        t0 = time.perf_counter()
        hungarian_solve(mat)
        py_ms = (time.perf_counter() - t0) * 1000.0
        t1 = time.perf_counter()
        linear_sum_assignment(mat)
        sc_ms = (time.perf_counter() - t1) * 1000.0
        print(f"  N={n:3d}x{n:3d} | educational_python={py_ms:8.2f}ms | scipy={sc_ms:6.2f}ms")


def run_quality_workload(n_orders: int, n_riders: int, trials: int = 3) -> None:
    cats = ["ICE_CREAM", "FRIED_SNACKS", "PIZZA", "BURGERS", "BIRYANI"]
    print(f"\n=== Quality Workload: {n_orders} orders / {n_riders} riders (trials={trials}) ===")
    for prof in (MultiObjectiveProfile.DISTANCE, MultiObjectiveProfile.TIME, MultiObjectiveProfile.QUALITY):
        q_means, viols, dists, tots = [], [], [], []
        tracemalloc.start()
        for t in range(trials):
            rng = random.Random(300 + t)
            riders = [
                BatchRider(f"R_{i}", 17.515 + rng.uniform(-0.01, 0.01), 78.625 + rng.uniform(-0.01, 0.01), 3)
                for i in range(n_riders)
            ]
            orders = [
                BatchOrder(
                    f"O_{j}",
                    17.516 + rng.uniform(-0.004, 0.004),
                    78.627 + rng.uniform(-0.004, 0.004),
                    17.520 + rng.uniform(-0.01, 0.01),
                    78.630 + rng.uniform(-0.01, 0.01),
                    prep_ready_mins=rng.uniform(1.0, 5.0),
                    deadline_mins=45.0,
                )
                for j in range(n_orders)
            ]
            cat_map = {o.order_id: cats[j % len(cats)] for j, o in enumerate(orders)}
            t0 = time.perf_counter()
            res = optimize_batches_quality_aware(riders, orders, cat_map, profile=prof, time_limit_seconds=1.0)
            tots.append((time.perf_counter() - t0) * 1000.0)
            q_means.append(res["mean_quality_at_delivery"])
            viols.append(res["quality_violations"])
            dists.append(res["total_distance_meters"])
        _, peak_mem = tracemalloc.get_traced_memory()
        tracemalloc.stop()
        print(
            f"  {prof.value:10s} | mean_Q={statistics.mean(q_means):.4f} | "
            f"viol={statistics.mean(viols):4.1f} | dist={statistics.mean(dists):8.1f}m | "
            f"med={statistics.median(tots):6.1f}ms p95={_percentile(tots, 95):6.1f}ms | "
            f"peak_mem={peak_mem / 1024:.1f}KiB"
        )


def main() -> int:
    parser = argparse.ArgumentParser(description="Run Phase 6 quality benchmarks.")
    parser.add_argument("--trials", type=int, default=3)
    args = parser.parse_args()
    benchmark_scipy_vs_educational()
    for no, nr in [(10, 3), (25, 5), (50, 10), (100, 20)]:
        run_quality_workload(no, nr, trials=args.trials)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
