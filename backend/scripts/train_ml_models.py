"""Reproducible Phase 7 ML Training Script (CPU-only, writes artifacts & registers in PostgreSQL)."""
from __future__ import annotations

import argparse
import asyncio
import json
import os

from core.ml_trainer import train_and_evaluate_suite


async def _register_in_pg(registry: dict) -> None:
    db_url = os.getenv("DATABASE_URL")
    if not db_url:
        return
    from database.pg_engine import PostgresEngineManager
    from database.postgres_config import DatabaseSettings
    from database.ml_repository import MLRepository

    settings = DatabaseSettings(
        backend="postgresql",
        database_url=db_url,
        test_database_url=db_url,
        pool_size=5,
        max_overflow=5,
        pool_timeout_seconds=10.0,
        pool_recycle_seconds=300,
        connect_timeout_seconds=5.0,
        echo_sql=False,
        postgis_enabled=True,
    )
    mgr = PostgresEngineManager(settings)
    repo = MLRepository(mgr.engine)
    try:
        for key in ("rf_eta", "xgb_eta", "xgb_prep", "xgb_delay"):
            art = registry["artifacts"][key]
            await repo.register_model(
                model_id=f"{registry['version']}_{key}",
                model_version=registry["version"],
                prediction_task=key,
                algorithm="RandomForest" if key.startswith("rf") else "XGBoost",
                dataset_version=registry["dataset_version"],
                dataset_provenance=registry["dataset_provenance"],
                is_synthetic=True,
                artifact_sha256=art["sha256"],
                metrics=registry["metrics"]["eta_regression"].get(
                    "random_forest" if key == "rf_eta" else "xgboost", {}
                ),
                is_active=True,
            )
    finally:
        await mgr.dispose()


def main() -> int:
    parser = argparse.ArgumentParser(description="Train Phase 7 ZestFlow ML models.")
    parser.add_argument("--records", type=int, default=10000)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    summary = train_and_evaluate_suite(n_records=args.records, seed=args.seed, save_artifacts=True)
    print(f"Trained {summary['dataset']['record_count']} synthetic records | selected={summary['selected_eta_algorithm']}")
    for name, vals in summary["eta_regression"].items():
        t = vals["test"]
        print(f"  ETA {name:18s} | MAE={t['mae']:.3f}m | RMSE={t['rmse']:.3f}m | R2={t['r2']:.4f} | P95={t['p95_abs_err']:.3f}m | <=2m={t['within_2m_pct']:.1f}% | <=5m={t['within_5m_pct']:.1f}%")
    for name, vals in summary["delay_classification"].items():
        print(f"  DELAY {name:18s} | F1={vals['f1']:.4f} | ROC-AUC={vals['roc_auc']:.4f} | PR-AUC={vals['pr_auc']:.4f} | Brier={vals['brier_score']:.4f}")
    if "registry" in summary:
        asyncio.run(_register_in_pg(summary["registry"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
