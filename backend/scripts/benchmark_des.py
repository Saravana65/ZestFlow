"""Reproducible Phase 8 Discrete-Event Simulation Benchmarks & Monte Carlo Comparison."""
from __future__ import annotations

import argparse

from core.des_simulator import (
    DiscreteEventSimulator,
    DispatchStrategy,
    ScenarioConfig,
    run_monte_carlo_comparison,
)


def main() -> int:
    parser = argparse.ArgumentParser(description="Run Phase 8 DES benchmarks and Monte Carlo comparison.")
    parser.add_argument("--seeds", type=int, default=3)
    args = parser.parse_args()

    print("=== Phase 8 Monte Carlo Paired Comparison (weekday_lunch, seeds=3) ===")
    strats = [
        DispatchStrategy.BASELINE_A_FIRST_AVAILABLE,
        DispatchStrategy.BASELINE_B_NEAREST,
        DispatchStrategy.STRATEGY_C_HUNGARIAN,
        DispatchStrategy.STRATEGY_D_BATCHING,
        DispatchStrategy.STRATEGY_E_QUALITY_KOT,
        DispatchStrategy.STRATEGY_F_INTEGRATED_ML,
    ]
    mc = run_monte_carlo_comparison("weekday_lunch", strats, seeds=[201 + i for i in range(args.seeds)])
    for name, m in mc["strategies"].items():
        print(
            f"  {name:28s} | comp={m['mean_completion_rate']:.3f} | deliv={m['mean_delivery_mins']:5.2f}±{m['std_delivery_mins']:4.2f}m | "
            f"on_time={m['mean_on_time_rate']:.3f} | qual={m['mean_quality']:.4f} | dist={m['mean_distance_km']:6.2f}km | wall={m['mean_wall_ms']:6.1f}ms"
        )

    print("\n=== Phase 8 Workload Scaling Benchmarks (STRATEGY_F_INTEGRATED_ML) ===")
    workloads = [
        ("50_orders_10_riders", 50, 10, 0.85, 60.0),
        ("100_orders_20_riders", 100, 20, 1.15, 90.0),
        ("250_orders_50_riders", 250, 50, 2.10, 120.0),
        ("500_orders_100_riders", 500, 100, 4.20, 120.0),
    ]
    for label, target_ord, n_riders, arr_rate, dur in workloads:
        cfg = ScenarioConfig(
            scenario_id=label,
            name=label,
            description="Scaling benchmark",
            seed=500,
            duration_mins=dur,
            n_restaurants=max(4, n_riders // 4),
            n_riders=n_riders,
            arrival_rate_per_min=arr_rate,
        )
        res = DiscreteEventSimulator(cfg, strategy=DispatchStrategy.STRATEGY_F_INTEGRATED_ML, record_events=False).run()
        print(
            f"  {label:22s} | gen={res['orders_generated']:3d} deliv={res['orders_delivered']:3d} comp={res['completion_rate']:.3f} | "
            f"events={res['events_processed']:4d} ({res['events_per_sec']:7.1f}/s) | wall={res['wall_clock_ms']:7.2f}ms | mem={res['peak_memory_kib']:6.1f}KiB"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
