"""Phase 9 10-Seed Paired Simulation Benchmark (Strategies A-G) & In-Memory Cache Eval."""
from __future__ import annotations

import argparse
import time

from core.des_simulator import DispatchStrategy, run_monte_carlo_comparison


def benchmark_in_memory_cache() -> None:
    cache: dict[tuple[str, str], float] = {}
    t0 = time.perf_counter()
    for i in range(10000):
        key = (f"N_{i % 200}", f"N_{(i * 7) % 200}")
        if key not in cache:
            cache[key] = 4.25
        _ = cache[key]
    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    print(f"=== In-Process Route Cache Check (10,000 lookups, {len(cache)} unique keys): {elapsed_ms:.2f}ms ===")


def main() -> int:
    parser = argparse.ArgumentParser(description="Run Phase 9 10-seed paired DES benchmarks.")
    parser.add_argument("--seeds", type=int, default=10)
    args = parser.parse_args()

    benchmark_in_memory_cache()
    strats = [
        DispatchStrategy.BASELINE_A_FIRST_AVAILABLE,
        DispatchStrategy.BASELINE_B_NEAREST,
        DispatchStrategy.STRATEGY_C_HUNGARIAN,
        DispatchStrategy.STRATEGY_D_BATCHING,
        DispatchStrategy.STRATEGY_E_QUALITY_KOT,
        DispatchStrategy.STRATEGY_F_INTEGRATED_ML,
        DispatchStrategy.STRATEGY_G_ADAPTIVE,
    ]
    seeds = [300 + i for i in range(args.seeds)]
    for sc in ("weekday_lunch", "rider_shortage", "high_quality_sensitive"):
        print(f"\n=== Scenario: {sc} (paired seeds={args.seeds}) ===")
        mc = run_monte_carlo_comparison(sc, strats, seeds=seeds)
        for name, m in mc["strategies"].items():
            print(
                f"  {name:28s} | comp={m['mean_completion_rate']:.3f} | deliv={m['mean_delivery_mins']:5.2f}±{m['std_delivery_mins']:4.2f}m | "
                f"on_time={m['mean_on_time_rate']:.3f} | qual={m['mean_quality']:.4f} | dist={m['mean_distance_km']:6.2f}km | wall={m['mean_wall_ms']:6.1f}ms"
            )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
