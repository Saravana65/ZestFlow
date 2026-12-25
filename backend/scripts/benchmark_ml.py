"""Reproducible Phase 7 ML Inference & Model Comparison Benchmark."""
from __future__ import annotations

import argparse
import math
import statistics
import time
import tracemalloc

from core.ml_dataset import ALL_FEATURES, generate_synthetic_delivery_dataset
from core.ml_inference import ETAPredictionMode, ml_inference_service
from core.ml_trainer import train_and_evaluate_suite


def _pct(vals: list[float], p: float) -> float:
    s = sorted(vals)
    return s[min(len(s) - 1, max(0, math.ceil((p / 100.0) * len(s)) - 1))]


def main() -> int:
    parser = argparse.ArgumentParser(description="Benchmark Phase 7 ML models and inference latency.")
    parser.add_argument("--records", type=int, default=10000)
    parser.add_argument("--trials", type=int, default=5)
    args = parser.parse_args()

    summary = train_and_evaluate_suite(n_records=args.records, seed=42, save_artifacts=True)
    ml_inference_service.load(force=True)

    print("=== Phase 7 ETA Model Comparison (Held-out Test) ===")
    for name, vals in summary["eta_regression"].items():
        t = vals["test"]
        print(f"  {name:18s} | MAE={t['mae']:.3f}m RMSE={t['rmse']:.3f}m R2={t['r2']:.4f} P95={t['p95_abs_err']:.3f}m train={vals['train_s']:.3f}s")

    df, _ = generate_synthetic_delivery_dataset(n_records=1000, seed=99)
    sample_dicts = df[ALL_FEATURES].to_dict(orient="records")

    print("\n=== Inference Latency & Memory Benchmarks ===")
    for batch_sz in (1, 10, 100, 1000):
        lats = []
        tracemalloc.start()
        for _ in range(args.trials):
            t0 = time.perf_counter()
            ml_inference_service.predict_batch(sample_dicts[:batch_sz], mode=ETAPredictionMode.AUTO)
            lats.append((time.perf_counter() - t0) * 1000.0)
        _, peak_mem = tracemalloc.get_traced_memory()
        tracemalloc.stop()
        print(f"  batch={batch_sz:4d} | med={statistics.median(lats):7.2f}ms | p95={_pct(lats, 95):7.2f}ms | peak_mem={peak_mem / 1024:.1f}KiB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
