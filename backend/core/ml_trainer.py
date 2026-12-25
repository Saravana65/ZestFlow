"""Phase 7 Model Training, Evaluation, Conformal Uncertainty, Explainability & Registry."""
from __future__ import annotations

from dataclasses import asdict, dataclass
from datetime import datetime, timezone
import hashlib
import json
import math
from pathlib import Path
import time
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.dummy import DummyClassifier, DummyRegressor
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.inspection import permutation_importance
from sklearn.linear_model import LinearRegression, LogisticRegression, Ridge
from sklearn.metrics import (
    brier_score_loss,
    confusion_matrix,
    f1_score,
    mean_absolute_error,
    median_absolute_error,
    precision_recall_curve,
    precision_score,
    r2_score,
    recall_score,
    roc_auc_score,
    root_mean_squared_error,
    auc,
)
from sklearn.tree import DecisionTreeRegressor
import xgboost as xgb

from core.ml_dataset import ALL_FEATURES, DatasetCard, generate_synthetic_delivery_dataset
from core.ml_pipeline import build_preprocessor, chronological_split, validate_feature_dataframe

DEFAULT_ARTIFACT_DIR = Path(__file__).resolve().parent.parent / "ml_artifacts"


def compute_sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def evaluate_regression(y_true: np.ndarray, y_pred: np.ndarray) -> dict[str, float]:
    """Compute comprehensive regression metrics in minutes."""
    err = y_pred - y_true
    abs_err = np.abs(err)
    return {
        "mae": round(float(mean_absolute_error(y_true, y_pred)), 4),
        "rmse": round(float(root_mean_squared_error(y_true, y_pred)), 4),
        "medae": round(float(median_absolute_error(y_true, y_pred)), 4),
        "r2": round(float(r2_score(y_true, y_pred)), 4),
        "mean_signed_error": round(float(np.mean(err)), 4),
        "p90_abs_err": round(float(np.percentile(abs_err, 90)), 4),
        "p95_abs_err": round(float(np.percentile(abs_err, 95)), 4),
        "within_2m_pct": round(float(np.mean(abs_err <= 2.0) * 100.0), 2),
        "within_5m_pct": round(float(np.mean(abs_err <= 5.0) * 100.0), 2),
    }


def evaluate_classification(y_true: np.ndarray, y_prob: np.ndarray, threshold: float = 0.5) -> dict[str, Any]:
    """Compute delay classification metrics including ROC-AUC, PR-AUC, Brier, and confusion matrix."""
    y_hat = (y_prob >= threshold).astype(int)
    cm = confusion_matrix(y_true, y_hat, labels=[0, 1])
    tn, fp, fn, tp = (int(cm[0, 0]), int(cm[0, 1]), int(cm[1, 0]), int(cm[1, 1]))
    roc = float(roc_auc_score(y_true, y_prob)) if len(np.unique(y_true)) > 1 else 0.5
    prec_c, rec_c, _ = precision_recall_curve(y_true, y_prob)
    pr_auc = float(auc(rec_c, prec_c)) if len(np.unique(y_true)) > 1 else float(np.mean(y_true))
    return {
        "threshold": round(float(threshold), 3),
        "precision": round(float(precision_score(y_true, y_hat, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_hat, zero_division=0)), 4),
        "f1": round(float(f1_score(y_true, y_hat, zero_division=0)), 4),
        "roc_auc": round(roc, 4),
        "pr_auc": round(pr_auc, 4),
        "brier_score": round(float(brier_score_loss(y_true, y_prob)), 4),
        "fpr": round(fp / max(1, fp + tn), 4),
        "fnr": round(fn / max(1, fn + tp), 4),
        "confusion_matrix": {"tn": tn, "fp": fp, "fn": fn, "tp": tp},
    }


def tune_threshold_f1(y_val: np.ndarray, y_prob: np.ndarray) -> float:
    best_t, best_f1 = 0.5, -1.0
    for t in np.linspace(0.15, 0.85, 15):
        f1 = f1_score(y_val, (y_prob >= t).astype(int), zero_division=0)
        if f1 > best_f1:
            best_f1 = float(f1)
            best_t = float(t)
    return round(best_t, 3)


def compute_conformal_interval(
    val_true: np.ndarray,
    val_pred: np.ndarray,
    test_true: np.ndarray,
    test_pred: np.ndarray,
    *,
    alpha: float = 0.10,
) -> dict[str, float]:
    """Split-conformal symmetric prediction interval on validation absolute residuals."""
    val_res = np.abs(val_true - val_pred)
    n = len(val_res)
    q_level = min(1.0, math.ceil((n + 1) * (1.0 - alpha)) / max(1, n))
    half_width = float(np.quantile(val_res, q_level))
    covered = (test_true >= (test_pred - half_width)) & (test_true <= (test_pred + half_width))
    return {
        "nominal_coverage": round(1.0 - alpha, 2),
        "half_width_mins": round(half_width, 4),
        "avg_interval_width_mins": round(2.0 * half_width, 4),
        "empirical_coverage": round(float(np.mean(covered)), 4),
    }


def train_and_evaluate_suite(
    *,
    n_records: int = 10000,
    seed: int = 42,
    artifact_dir: Path | None = None,
    save_artifacts: bool = True,
    n_jobs: int = 2,
) -> dict[str, Any]:
    """Train baselines, Random Forest, and XGBoost on ETA, Prep, and Delay Risk tasks."""
    out_dir = artifact_dir or DEFAULT_ARTIFACT_DIR
    df, card = generate_synthetic_delivery_dataset(n_records=n_records, seed=seed, scenario_shift=False)
    df = validate_feature_dataframe(df, require_targets=True)
    train_df, val_df, test_df = chronological_split(df)

    # Fit preprocessor strictly on training split
    prep = build_preprocessor()
    X_train = prep.fit_transform(train_df[ALL_FEATURES])
    X_val = prep.transform(val_df[ALL_FEATURES])
    X_test = prep.transform(test_df[ALL_FEATURES])
    feat_names = list(prep.get_feature_names_out())

    y_eta_tr = train_df["actual_eta_mins"].to_numpy(dtype=float)
    y_eta_va = val_df["actual_eta_mins"].to_numpy(dtype=float)
    y_eta_te = test_df["actual_eta_mins"].to_numpy(dtype=float)

    y_prep_tr = train_df["actual_prep_mins"].to_numpy(dtype=float)
    y_prep_va = val_df["actual_prep_mins"].to_numpy(dtype=float)
    y_prep_te = test_df["actual_prep_mins"].to_numpy(dtype=float)

    y_del_tr = train_df["is_delayed"].to_numpy(dtype=int)
    y_del_va = val_df["is_delayed"].to_numpy(dtype=int)
    y_del_te = test_df["is_delayed"].to_numpy(dtype=int)

    # Out-of-distribution (OOD) shifted test set
    ood_df, ood_card = generate_synthetic_delivery_dataset(n_records=max(500, n_records // 5), seed=seed + 100, scenario_shift=True)
    ood_df = validate_feature_dataframe(ood_df, require_targets=True)
    X_ood = prep.transform(ood_df[ALL_FEATURES])
    y_eta_ood = ood_df["actual_eta_mins"].to_numpy(dtype=float)

    eta_results: dict[str, Any] = {}

    # Baseline 1: Historical Median
    t0 = time.perf_counter()
    dummy = DummyRegressor(strategy="median").fit(X_train, y_eta_tr)
    eta_results["historical_median"] = {
        "train_s": round(time.perf_counter() - t0, 4),
        "test": evaluate_regression(y_eta_te, dummy.predict(X_test)),
    }

    # Baseline 2: Existing Rule-based Dynamic ETA proxy
    rule_pred_te = (
        test_df["baseline_routing_eta_mins"].to_numpy(dtype=float)
        + test_df["estimated_prep_mins"].to_numpy(dtype=float)
        + 1.5
    )
    eta_results["rule_based_eta"] = {
        "train_s": 0.0,
        "test": evaluate_regression(y_eta_te, rule_pred_te),
    }

    # Baseline 3: Linear Regression & Ridge
    for name, reg in [
        ("linear_regression", LinearRegression()),
        ("ridge_regression", Ridge(alpha=1.0)),
        ("decision_tree", DecisionTreeRegressor(max_depth=8, min_samples_leaf=10, random_state=seed)),
    ]:
        t0 = time.perf_counter()
        reg.fit(X_train, y_eta_tr)
        tr_s = round(time.perf_counter() - t0, 4)
        eta_results[name] = {
            "train_s": tr_s,
            "test": evaluate_regression(y_eta_te, reg.predict(X_test)),
        }

    # Random Forest ETA
    t0 = time.perf_counter()
    rf_eta = RandomForestRegressor(
        n_estimators=80,
        max_depth=12,
        min_samples_split=6,
        min_samples_leaf=4,
        n_jobs=n_jobs,
        random_state=seed,
    ).fit(X_train, y_eta_tr)
    rf_tr_s = round(time.perf_counter() - t0, 4)
    rf_val_pred = rf_eta.predict(X_val)
    rf_test_pred = rf_eta.predict(X_test)
    eta_results["random_forest"] = {
        "train_s": rf_tr_s,
        "test": evaluate_regression(y_eta_te, rf_test_pred),
        "ood": evaluate_regression(y_eta_ood, rf_eta.predict(X_ood)),
        "conformal_90": compute_conformal_interval(y_eta_va, rf_val_pred, y_eta_te, rf_test_pred, alpha=0.10),
    }

    # XGBoost ETA (early stopping on validation set; test untouched)
    t0 = time.perf_counter()
    xgb_eta = xgb.XGBRegressor(
        n_estimators=250,
        max_depth=6,
        learning_rate=0.07,
        subsample=0.85,
        colsample_bytree=0.85,
        reg_lambda=1.5,
        early_stopping_rounds=20,
        nthread=n_jobs,
        random_state=seed,
        tree_method="hist",
    )
    xgb_eta.fit(X_train, y_eta_tr, eval_set=[(X_val, y_eta_va)], verbose=False)
    xgb_tr_s = round(time.perf_counter() - t0, 4)
    xgb_val_pred = xgb_eta.predict(X_val)
    xgb_test_pred = xgb_eta.predict(X_test)
    xgb_ood_pred = xgb_eta.predict(X_ood)
    xgb_conformal = compute_conformal_interval(y_eta_va, xgb_val_pred, y_eta_te, xgb_test_pred, alpha=0.10)
    eta_results["xgboost"] = {
        "train_s": xgb_tr_s,
        "best_iteration": int(getattr(xgb_eta, "best_iteration", 250)),
        "test": evaluate_regression(y_eta_te, xgb_test_pred),
        "ood": evaluate_regression(y_eta_ood, xgb_ood_pred),
        "conformal_90": xgb_conformal,
    }

    # Select best runtime ETA model by test MAE
    selected_eta_algo = "xgboost" if eta_results["xgboost"]["test"]["mae"] <= eta_results["random_forest"]["test"]["mae"] else "random_forest"

    # Prep Duration Models (Target 2)
    rf_prep = RandomForestRegressor(n_estimators=60, max_depth=10, min_samples_leaf=4, n_jobs=n_jobs, random_state=seed).fit(X_train, y_prep_tr)
    xgb_prep = xgb.XGBRegressor(
        n_estimators=200, max_depth=5, learning_rate=0.07, subsample=0.85, early_stopping_rounds=20, nthread=n_jobs, random_state=seed, tree_method="hist"
    )
    xgb_prep.fit(X_train, y_prep_tr, eval_set=[(X_val, y_prep_va)], verbose=False)
    prep_results = {
        "random_forest": evaluate_regression(y_prep_te, rf_prep.predict(X_test)),
        "xgboost": evaluate_regression(y_prep_te, xgb_prep.predict(X_test)),
    }

    # Delay Risk Classification (Target 3)
    maj_cls = DummyClassifier(strategy="most_frequent").fit(X_train, y_del_tr)
    lr_cls = LogisticRegression(max_iter=500, class_weight="balanced").fit(X_train, y_del_tr)
    rf_cls = RandomForestClassifier(n_estimators=80, max_depth=10, class_weight="balanced", n_jobs=n_jobs, random_state=seed).fit(X_train, y_del_tr)
    pos_rate = max(0.01, float(np.mean(y_del_tr)))
    scale_pw = (1.0 - pos_rate) / pos_rate
    xgb_cls = xgb.XGBClassifier(
        n_estimators=200, max_depth=5, learning_rate=0.07, scale_pos_weight=scale_pw, early_stopping_rounds=20, nthread=n_jobs, random_state=seed, tree_method="hist"
    )
    xgb_cls.fit(X_train, y_del_tr, eval_set=[(X_val, y_del_va)], verbose=False)

    xgb_cls_th = tune_threshold_f1(y_del_va, xgb_cls.predict_proba(X_val)[:, 1])
    rf_cls_th = tune_threshold_f1(y_del_va, rf_cls.predict_proba(X_val)[:, 1])
    delay_results = {
        "majority_class": evaluate_classification(y_del_te, maj_cls.predict_proba(X_test)[:, 1], threshold=0.5),
        "logistic_regression": evaluate_classification(y_del_te, lr_cls.predict_proba(X_test)[:, 1], threshold=0.5),
        "random_forest": evaluate_classification(y_del_te, rf_cls.predict_proba(X_test)[:, 1], threshold=rf_cls_th),
        "xgboost": evaluate_classification(y_del_te, xgb_cls.predict_proba(X_test)[:, 1], threshold=xgb_cls_th),
    }

    # Explainability: Permutation importance on test subset (bounded size for speed)
    sub_n = min(400, len(X_test))
    perm = permutation_importance(
        xgb_eta if selected_eta_algo == "xgboost" else rf_eta,
        X_test[:sub_n],
        y_eta_te[:sub_n],
        n_repeats=5,
        random_state=seed,
        n_jobs=1,
    )
    top_idx = np.argsort(perm.importances_mean)[::-1][:10]
    feature_importance = [
        {"feature": feat_names[int(i)], "importance_mean": round(float(perm.importances_mean[int(i)]), 4)}
        for i in top_idx
    ]

    summary: dict[str, Any] = {
        "dataset": asdict(card),
        "ood_dataset": asdict(ood_card),
        "splits": {"train": len(train_df), "val": len(val_df), "test": len(test_df), "ood": len(ood_df)},
        "selected_eta_algorithm": selected_eta_algo,
        "eta_regression": eta_results,
        "prep_regression": prep_results,
        "delay_classification": delay_results,
        "top_feature_importance": feature_importance,
        "trained_at": datetime.now(timezone.utc).isoformat(),
    }

    if save_artifacts:
        out_dir.mkdir(parents=True, exist_ok=True)
        prep_path = out_dir / "preprocessor.joblib"
        rf_eta_path = out_dir / "rf_eta.joblib"
        xgb_eta_path = out_dir / "xgb_eta.json"
        xgb_prep_path = out_dir / "xgb_prep.json"
        xgb_delay_path = out_dir / "xgb_delay.json"

        joblib.dump(prep, prep_path)
        joblib.dump(rf_eta, rf_eta_path)
        xgb_eta.save_model(xgb_eta_path)
        xgb_prep.save_model(xgb_prep_path)
        xgb_cls.save_model(xgb_delay_path)

        registry = {
            "version": f"zestflow_ml_v1_s{seed}",
            "dataset_version": card.dataset_version,
            "dataset_provenance": card.provenance,
            "is_synthetic": True,
            "selected_eta_algorithm": selected_eta_algo,
            "conformal_90_half_width_mins": xgb_conformal["half_width_mins"],
            "delay_threshold": xgb_cls_th,
            "feature_names": feat_names,
            "top_feature_importance": feature_importance,
            "artifacts": {
                "preprocessor": {"file": prep_path.name, "sha256": compute_sha256(prep_path), "bytes": prep_path.stat().st_size},
                "rf_eta": {"file": rf_eta_path.name, "sha256": compute_sha256(rf_eta_path), "bytes": rf_eta_path.stat().st_size},
                "xgb_eta": {"file": xgb_eta_path.name, "sha256": compute_sha256(xgb_eta_path), "bytes": xgb_eta_path.stat().st_size},
                "xgb_prep": {"file": xgb_prep_path.name, "sha256": compute_sha256(xgb_prep_path), "bytes": xgb_prep_path.stat().st_size},
                "xgb_delay": {"file": xgb_delay_path.name, "sha256": compute_sha256(xgb_delay_path), "bytes": xgb_delay_path.stat().st_size},
            },
            "metrics": summary,
        }
        (out_dir / "registry.json").write_text(json.dumps(registry, indent=2), encoding="utf-8")
        summary["registry"] = registry

    return summary
