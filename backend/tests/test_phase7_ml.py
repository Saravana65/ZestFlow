"""Phase 7 Automated Tests: Dataset, Pipeline, RF/XGBoost, Conformal Uncertainty, API & PostgreSQL."""
from __future__ import annotations

import os
from pathlib import Path

from fastapi.testclient import TestClient
import numpy as np
import pytest

from core.dynamic_eta import DynamicETAEngine
from core.freshness_engine import assess_order_quality
from core.ml_dataset import ALL_FEATURES, generate_synthetic_delivery_dataset
from core.ml_inference import ETAPredictionMode, MLInferenceService
from core.ml_pipeline import build_preprocessor, chronological_split, validate_feature_dataframe
from core.ml_trainer import train_and_evaluate_suite
import main


def test_synthetic_dataset_determinism_and_validation() -> None:
    df1, card1 = generate_synthetic_delivery_dataset(n_records=120, seed=7)
    df2, _ = generate_synthetic_delivery_dataset(n_records=120, seed=7)
    assert card1.is_synthetic is True
    assert df1.equals(df2)

    bad = df1.copy()
    bad.loc[0, "road_distance_km"] = -1.5
    with pytest.raises(ValueError, match="Negative"):
        validate_feature_dataframe(bad)

    bad_inf = df1.copy()
    bad_inf.loc[0, "traffic_multiplier"] = np.inf
    with pytest.raises(ValueError, match="Non-finite"):
        validate_feature_dataframe(bad_inf)


def test_leakage_free_split_and_unseen_category_handling() -> None:
    df, _ = generate_synthetic_delivery_dataset(n_records=100, seed=11)
    tr, va, te = chronological_split(df)
    assert tr["order_ts"].max() <= va["order_ts"].min()
    assert va["order_ts"].max() <= te["order_ts"].min()

    prep = build_preprocessor()
    X_tr = prep.fit_transform(tr[ALL_FEATURES])
    te_unseen = te.copy()
    te_unseen.loc[te_unseen.index[0], "food_category"] = "UNSEEN_CUISINE"
    te_unseen.loc[te_unseen.index[0], "road_distance_km"] = np.nan
    X_te = prep.transform(te_unseen[ALL_FEATURES])
    assert X_te.shape[1] == X_tr.shape[1]
    assert np.isfinite(X_te).all()


def test_train_rf_xgboost_conformal_and_checksum_fallback(tmp_path: Path) -> None:
    summary = train_and_evaluate_suite(n_records=600, seed=21, artifact_dir=tmp_path, save_artifacts=True, n_jobs=1)
    assert summary["eta_regression"]["xgboost"]["test"]["mae"] > 0.0
    assert summary["eta_regression"]["random_forest"]["test"]["r2"] > 0.3
    assert summary["delay_classification"]["xgboost"]["roc_auc"] > 0.65
    assert 0.70 <= summary["eta_regression"]["xgboost"]["conformal_90"]["empirical_coverage"] <= 1.0

    svc = MLInferenceService(artifact_dir=tmp_path)
    assert svc.load() is True
    sample = {
        "road_distance_km": 3.2,
        "rider_to_rest_km": 0.9,
        "baseline_routing_eta_mins": 11.5,
        "estimated_prep_mins": 12.0,
        "traffic_multiplier": 1.35,
        "batch_size": 2.0,
        "vehicle_type": "BIKE",
        "weather_condition": "LIGHT_RAIN",
        "food_category": "PIZZA",
    }
    res_xgb = svc.predict_single(sample, mode=ETAPredictionMode.XGBOOST)
    res_rf = svc.predict_single(sample, mode=ETAPredictionMode.RANDOM_FOREST)
    res_rule = svc.predict_single(sample, mode=ETAPredictionMode.RULE_BASED)
    assert res_xgb.predicted_eta_mins >= 2.0 and res_xgb.eta_lower_mins <= res_xgb.predicted_eta_mins <= res_xgb.eta_upper_mins
    assert res_rf.prediction_source == "RANDOM_FOREST"
    assert res_rule.prediction_source == "RULE_BASED"
    assert res_xgb.is_synthetic_trained is True

    # Tamper with artifact to verify SHA-256 rejection & explicit fallback
    (tmp_path / "xgb_eta.json").write_text("{corrupted", encoding="utf-8")
    svc_tampered = MLInferenceService(artifact_dir=tmp_path)
    res_fb = svc_tampered.predict_single(sample, mode=ETAPredictionMode.AUTO)
    assert res_fb.fallback_used is True
    assert res_fb.prediction_source == "RULE_BASED_FALLBACK"


def test_dynamic_eta_and_quality_conservative_integration(tmp_path: Path) -> None:
    train_and_evaluate_suite(n_records=400, seed=31, artifact_dir=tmp_path, save_artifacts=True, n_jobs=1)
    svc = MLInferenceService(artifact_dir=tmp_path)
    eta_res = DynamicETAEngine().compute_ml_enhanced_eta(
        {
            "road_distance_km": 2.0,
            "baseline_routing_eta_mins": 8.0,
            "estimated_prep_mins": 10.0,
            "food_category": "FRIES",
        },
        service=svc,
    )
    assert eta_res["predicted_eta_mins"] >= 2.0
    # Conservative quality check using upper conformal bound
    transit_cons = max(2.0, eta_res["eta_upper_mins"] - 10.0)
    qa = assess_order_quality("ORD-ML-QA", "FRIES", post_ready_wait_mins=2.0, transit_mins=transit_cons)
    assert 0.0 <= qa.quality_at_delivery <= 1.0


def test_ml_api_endpoints_and_postgres_persistence(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    train_and_evaluate_suite(n_records=400, seed=42, artifact_dir=tmp_path, save_artifacts=True, n_jobs=1)
    from core import ml_inference as ml_inf_mod

    monkeypatch.setattr(ml_inf_mod, "ml_inference_service", MLInferenceService(artifact_dir=tmp_path))

    with TestClient(main.app) as client:
        r1 = client.post(
            "/ml/predict-eta",
            json={
                "order_id": "ORD-ML-API-1",
                "mode": "AUTO",
                "road_distance_km": 2.8,
                "baseline_routing_eta_mins": 10.0,
                "estimated_prep_mins": 11.0,
                "food_category": "BIRYANI",
                "persist": False,
            },
        )
        assert r1.status_code == 200, r1.text
        d1 = r1.json()
        assert d1["is_synthetic_trained"] is True
        assert d1["predicted_eta_mins"] >= 2.0

        r2 = client.post(
            "/ml/predict-batch",
            json={
                "mode": "RANDOM_FOREST",
                "items": [{"order_id": "B1", "road_distance_km": 1.5}, {"order_id": "B2", "road_distance_km": 4.0}],
            },
        )
        assert r2.status_code == 200
        assert r2.json()["count"] == 2

        assert client.post("/ml/predict-prep", json={"order_id": "P1"}).status_code == 200
        assert client.post("/ml/predict-delay-risk", json={"order_id": "D1"}).status_code == 200
        assert client.get("/ml/models").status_code == 200
        assert client.get("/ml/models/comparison").status_code == 200
        assert client.get("/ml/health").status_code == 200


@pytest.mark.asyncio
async def test_postgres_ml_repository_persistence(tmp_path: Path) -> None:
    pg_url = os.getenv("TEST_DATABASE_URL")
    if not pg_url or not pg_url.startswith("postgresql"):
        pytest.skip("PostgreSQL TEST_DATABASE_URL not configured")

    from database.pg_engine import PostgresEngineManager
    from database.postgres_config import DatabaseSettings
    from database.ml_repository import MLRepository

    settings = DatabaseSettings(
        backend="postgresql",
        database_url=pg_url,
        test_database_url=pg_url,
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
        await repo.register_model(
            model_id="test_ml_xgb_v1",
            model_version="zestflow_ml_v1_test",
            prediction_task="xgb_eta",
            algorithm="XGBoost",
            dataset_version="synthetic_zestflow_v1_s42",
            dataset_provenance="synthetic_zestflow_v1",
            is_synthetic=True,
            artifact_sha256="0" * 64,
            metrics={"mae": 2.5},
        )
        log_id = await repo.log_prediction(
            order_id="ORD-PG-ML-001",
            model_version="zestflow_ml_v1_test",
            prediction_source="XGBOOST",
            predicted_eta_mins=24.5,
            eta_lower_mins=19.5,
            eta_upper_mins=29.5,
            predicted_prep_mins=11.0,
            delay_risk_prob=0.18,
            delay_risk_label="LOW",
            rule_based_eta_mins=23.0,
            fallback_used=False,
            latency_ms=1.25,
            is_synthetic_trained=True,
        )
        assert log_id > 0
        models = await repo.list_models()
        preds = await repo.list_predictions(limit=10)
        assert any(m["model_id"] == "test_ml_xgb_v1" for m in models)
        assert any(p["order_id"] == "ORD-PG-ML-001" for p in preds)
    finally:
        await mgr.dispose()
