"""Phase 9 10-Seed Paired Simulation Benchmark, ML Ablation & CSV/JSON Export."""
from __future__ import annotations

import argparse
import csv
import json
from pathlib import Path
import time

from core.des_simulator import DispatchStrategy, run_monte_carlo_comparison
from core.ml_inference import ETAPredictionMode


def benchmark_in_memory_cache() -> None:
    cache: dict[tuple[str, str], float] = {}
    t0 = time.perf_counter()
    for i in range(10000):
        key = (f"N_{i % 200}", f"N_{(i * 7) % 200}")
        if key not in cache:
            cache[key] = 4.25
        _ = cache[key]
    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    print(f"=== In-Process Route Cache Check (10,000 lookups, 200 unique keys): {elapsed_ms:.2f}ms ===")


def run_ml_ablation(seeds: list[int]) -> list[dict]:
    print("\n=== Controlled ML Ablation (weekday_lunch, STRATEGY_G_ADAPTIVE, paired seeds) ===")
    modes = [
        ("ML_DISABLED", None),
        ("RULE_BASED", ETAPredictionMode.RULE_BASED),
        ("RANDOM_FOREST", ETAPredictionMode.RANDOM_FOREST),
        ("XGBOOST", ETAPredictionMode.XGBOOST),
    ]
    ablation_rows = []
    for label, mode in modes:
        mc = run_monte_carlo_comparison(
            "weekday_lunch",
            [DispatchStrategy.STRATEGY_G_ADAPTIVE],
            seeds=seeds,
            ml_mode=mode,
        )
        m = mc["strategies"]["STRATEGY_G_ADAPTIVE"]
        row = {"ml_variant": label, **m}
        ablation_rows.append(row)
        print(
            f"  {label:15s} | comp={m['mean_completion_rate']:.3f} | deliv={m['mean_delivery_mins']:5.2f}m | "
            f"on_time={m['mean_on_time_rate']:.3f} | qual={m['mean_quality']:.4f} | ml_ms={m['mean_ml_inference_ms']:5.2f}ms"
        )
    return ablation_rows


def main() -> int:
    parser = argparse.ArgumentParser(description="Run Phase 9 10-seed paired DES benchmarks.")
    parser.add_argument("--seeds", type=int, default=10)
    parser.add_argument("--export-dir", type=str, default="../docs/zestflow3/phase9")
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
    all_raw_runs: list[dict] = []
    for sc in ("weekday_lunch", "rider_shortage", "high_quality_sensitive"):
        print(f"\n=== Scenario: {sc} (paired seeds={args.seeds}) ===")
        mc = run_monte_carlo_comparison(sc, strats, seeds=seeds)
        all_raw_runs.extend(mc["raw_runs"])
        for name, m in mc["strategies"].items():
            print(
                f"  {name:28s} | comp_elig={m['mean_completion_rate']:.3f} comp_gen={m['mean_completion_rate_generated']:.3f} | "
                f"deliv={m['mean_delivery_mins']:5.2f}±{m['std_delivery_mins']:4.2f}m | on_time={m['mean_on_time_rate']:.3f} | "
                f"qual={m['mean_quality']:.4f} | dist={m['mean_distance_km']:6.2f}km | ortools={m['mean_ortools_invocations']:4.1f} ({m['mean_ortools_ms']:6.1f}ms) | "
                f"adap=H:{m['adaptive_hungarian_total']}/B:{m['adaptive_quality_batch_total']}/S:{m['adaptive_skipped_total']} | wall={m['mean_wall_ms']:6.1f}ms"
            )

    ablation = run_ml_ablation(seeds)

    out_dir = Path(args.export_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    json_path = out_dir / "phase9_raw_runs.json"
    json_path.write_text(json.dumps({"raw_runs": all_raw_runs, "ml_ablation": ablation}, indent=2), encoding="utf-8")

    csv_path = out_dir / "phase9_raw_runs.csv"
    if all_raw_runs:
        flat_rows = [{**r, "adaptive_decisions": json.dumps(r["adaptive_decisions"])} for r in all_raw_runs]
        with csv_path.open("w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=list(flat_rows[0].keys()))
            writer.writeheader()
            writer.writerows(flat_rows)
    print(f"\nExported {len(all_raw_runs)} raw runs to {csv_path} and {json_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
