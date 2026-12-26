"""Phase 7 ML Inference Service, Dynamic ETA Integration & Drift Monitor."""
from __future__ import annotations

from dataclasses import asdict, dataclass
from enum import Enum
import json
import math
from pathlib import Path
import threading
import time
from typing import Any, Optional

import joblib
import numpy as np
import pandas as pd
import xgboost as xgb

from core.ml_dataset import ALL_FEATURES
from core.ml_pipeline import feature_dict_to_dataframe, feature_dicts_to_dataframe, validate_feature_dataframe
from core.ml_trainer import DEFAULT_ARTIFACT_DIR, compute_sha256


class ETAPredictionMode(str, Enum):
    RULE_BASED = "RULE_BASED"
    RANDOM_FOREST = "RANDOM_FOREST"
    XGBOOST = "XGBOOST"
    AUTO = "AUTO"


@dataclass
class ETAPredictionResult:
    predicted_eta_mins: float
    eta_lower_mins: float
    eta_upper_mins: float
    predicted_prep_mins: float
    delay_risk_prob: float
    delay_risk_label: str
    rule_based_eta_mins: float
    prediction_source: str
    model_version: str
    is_synthetic_trained: bool
    fallback_used: bool
    latency_ms: float
    top_contributors: list[dict[str, Any]]


class MLInferenceService:
    """Thread-safe lazy loader & inference engine with SHA-256 checksum verification and fallback."""

    def __init__(self, artifact_dir: Path | None = None) -> None:
        self.artifact_dir = artifact_dir or DEFAULT_ARTIFACT_DIR
        self._load_lock = threading.Lock()
        self._loaded = False
        self._registry: dict[str, Any] = {}
        self._prep = None
        self._rf_eta = None
        self._xgb_eta: Optional[xgb.XGBRegressor] = None
        self._xgb_prep: Optional[xgb.XGBRegressor] = None
        self._xgb_delay: Optional[xgb.XGBClassifier] = None
        self._load_error: Optional[str] = None

        # Lightweight monitoring counters
        self.total_predictions = 0
        self.fallback_count = 0
        self.missing_feature_events = 0
        self.latencies_ms: list[float] = []
        self.predicted_etas: list[float] = []

    def _verify_artifact(self, key: str) -> Path:
        meta = self._registry["artifacts"][key]
        path = self.artifact_dir / meta["file"]
        if not path.exists():
            raise FileNotFoundError(f"Missing artifact {path}")
        if compute_sha256(path) != meta["sha256"]:
            raise ValueError(f"Checksum mismatch for {path}")
        return path

    def load(self, force: bool = False) -> bool:
        if self._loaded and not force:
            return self._load_error is None
        with self._load_lock:
            if self._loaded and not force:
                return self._load_error is None
            reg_path = self.artifact_dir / "registry.json"
            if not reg_path.exists():
                self._load_error = "registry.json not found; using rule-based fallback"
                self._loaded = True
                return False
            try:
                self._registry = json.loads(reg_path.read_text(encoding="utf-8"))
                self._prep = joblib.load(self._verify_artifact("preprocessor"))
                self._rf_eta = joblib.load(self._verify_artifact("rf_eta"))

                xgb_eta = xgb.XGBRegressor()
                xgb_eta.load_model(self._verify_artifact("xgb_eta"))
                self._xgb_eta = xgb_eta

                xgb_prep = xgb.XGBRegressor()
                xgb_prep.load_model(self._verify_artifact("xgb_prep"))
                self._xgb_prep = xgb_prep

                xgb_delay = xgb.XGBClassifier()
                xgb_delay.load_model(self._verify_artifact("xgb_delay"))
                self._xgb_delay = xgb_delay

                self._load_error = None
                self._loaded = True
                return True
            except Exception as exc:
                self._load_error = str(exc)
                self._prep = None
                self._loaded = True
                return False

    @staticmethod
    def _rule_based_eta(row: dict[str, Any]) -> float:
        base_route = float(row.get("baseline_routing_eta_mins") or 10.0)
        est_prep = float(row.get("estimated_prep_mins") or 10.0)
        batch_sz = max(1.0, float(row.get("batch_size") or 1.0))
        return round(max(2.0, min(240.0, base_route + est_prep + (batch_sz - 1.0) * 2.5 + 1.5)), 2)

    def predict_single(
        self,
        features: dict[str, Any],
        *,
        mode: ETAPredictionMode = ETAPredictionMode.AUTO,
    ) -> ETAPredictionResult:
        t0 = time.perf_counter()
        self.total_predictions += 1
        rule_eta = self._rule_based_eta(features)

        missing_keys = [k for k in ALL_FEATURES if k not in features or features[k] is None]
        if missing_keys:
            self.missing_feature_events += 1

        if mode == ETAPredictionMode.RULE_BASED or not self.load():
            self.fallback_count += 1
            ms = round((time.perf_counter() - t0) * 1000.0, 4)
            self.latencies_ms.append(ms)
            self.predicted_etas.append(rule_eta)
            return ETAPredictionResult(
                predicted_eta_mins=rule_eta,
                eta_lower_mins=round(max(2.0, rule_eta - 4.0), 2),
                eta_upper_mins=round(rule_eta + 5.0, 2),
                predicted_prep_mins=round(float(features.get("estimated_prep_mins") or 10.0), 2),
                delay_risk_prob=0.15,
                delay_risk_label="LOW",
                rule_based_eta_mins=rule_eta,
                prediction_source="RULE_BASED_FALLBACK" if mode != ETAPredictionMode.RULE_BASED else "RULE_BASED",
                model_version="rule_based_v1",
                is_synthetic_trained=False,
                fallback_used=mode != ETAPredictionMode.RULE_BASED,
                latency_ms=ms,
                top_contributors=[],
            )

        df = feature_dict_to_dataframe(features)
        X = self._prep.transform(df[ALL_FEATURES])

        selected = self._registry.get("selected_eta_algorithm", "xgboost")
        use_rf = mode == ETAPredictionMode.RANDOM_FOREST or (mode == ETAPredictionMode.AUTO and selected == "random_forest")
        if use_rf and self._rf_eta is not None:
            raw_eta = float(self._rf_eta.predict(X)[0])
            source = "RANDOM_FOREST"
        else:
            assert self._xgb_eta is not None
            raw_eta = float(self._xgb_eta.predict(X)[0])
            source = "XGBOOST"

        if not math.isfinite(raw_eta):
            raw_eta = rule_eta
            source = "RULE_BASED_FALLBACK"
            self.fallback_count += 1

        pred_eta = round(max(2.0, min(240.0, raw_eta)), 2)
        hw = float(self._registry.get("conformal_90_half_width_mins", 4.5))
        low_eta = round(max(2.0, pred_eta - hw), 2)
        high_eta = round(min(240.0, pred_eta + hw), 2)

        assert self._xgb_prep is not None and self._xgb_delay is not None
        raw_prep = float(self._xgb_prep.predict(X)[0])
        pred_prep = round(max(1.0, min(180.0, raw_prep if math.isfinite(raw_prep) else float(df["estimated_prep_mins"].iloc[0]))), 2)
        delay_prob = round(float(np.clip(self._xgb_delay.predict_proba(X)[0, 1], 0.0, 1.0)), 4)
        th = float(self._registry.get("delay_threshold", 0.5))
        risk_label = "HIGH" if delay_prob >= max(0.75, th) else ("MEDIUM" if delay_prob >= th else "LOW")

        ms = round((time.perf_counter() - t0) * 1000.0, 4)
        self.latencies_ms.append(ms)
        self.predicted_etas.append(pred_eta)

        return ETAPredictionResult(
            predicted_eta_mins=pred_eta,
            eta_lower_mins=low_eta,
            eta_upper_mins=high_eta,
            predicted_prep_mins=pred_prep,
            delay_risk_prob=delay_prob,
            delay_risk_label=risk_label,
            rule_based_eta_mins=rule_eta,
            prediction_source=source,
            model_version=str(self._registry.get("version", "zestflow_ml_v1")),
            is_synthetic_trained=bool(self._registry.get("is_synthetic", True)),
            fallback_used=False,
            latency_ms=ms,
            top_contributors=list(self._registry.get("top_feature_importance", []))[:5],
        )

    def predict_batch(
        self,
        items: list[dict[str, Any]],
        *,
        mode: ETAPredictionMode = ETAPredictionMode.AUTO,
    ) -> list[ETAPredictionResult]:
        """Vectorized batch inference preserving validation, checksums, ordering, and fallback."""
        if not items:
            return []
        t0 = time.perf_counter()
        n = len(items)
        self.total_predictions += n

        rule_etas = [self._rule_based_eta(item) for item in items]
        for item in items:
            if any(k not in item or item[k] is None for k in ALL_FEATURES):
                self.missing_feature_events += 1

        if mode == ETAPredictionMode.RULE_BASED or not self.load():
            self.fallback_count += n
            total_ms = round((time.perf_counter() - t0) * 1000.0, 4)
            per_ms = round(total_ms / n, 4)
            self.latencies_ms.append(total_ms)
            self.predicted_etas.extend(rule_etas)
            return [
                ETAPredictionResult(
                    predicted_eta_mins=r_eta,
                    eta_lower_mins=round(max(2.0, r_eta - 4.0), 2),
                    eta_upper_mins=round(r_eta + 5.0, 2),
                    predicted_prep_mins=round(float(item.get("estimated_prep_mins") or 10.0), 2),
                    delay_risk_prob=0.15,
                    delay_risk_label="LOW",
                    rule_based_eta_mins=r_eta,
                    prediction_source="RULE_BASED_FALLBACK" if mode != ETAPredictionMode.RULE_BASED else "RULE_BASED",
                    model_version="rule_based_v1",
                    is_synthetic_trained=False,
                    fallback_used=mode != ETAPredictionMode.RULE_BASED,
                    latency_ms=per_ms,
                    top_contributors=[],
                )
                for item, r_eta in zip(items, rule_etas)
            ]

        df = feature_dicts_to_dataframe(items)
        X = self._prep.transform(df[ALL_FEATURES])

        selected = self._registry.get("selected_eta_algorithm", "xgboost")
        use_rf = mode == ETAPredictionMode.RANDOM_FOREST or (mode == ETAPredictionMode.AUTO and selected == "random_forest")
        if use_rf and self._rf_eta is not None:
            raw_etas = self._rf_eta.predict(X)
            base_source = "RANDOM_FOREST"
        else:
            assert self._xgb_eta is not None
            raw_etas = self._xgb_eta.predict(X)
            base_source = "XGBOOST"

        assert self._xgb_prep is not None and self._xgb_delay is not None
        raw_preps = self._xgb_prep.predict(X)
        delay_probs = np.clip(self._xgb_delay.predict_proba(X)[:, 1], 0.0, 1.0)

        hw = float(self._registry.get("conformal_90_half_width_mins", 4.5))
        th = float(self._registry.get("delay_threshold", 0.5))
        ver = str(self._registry.get("version", "zestflow_ml_v1"))
        is_syn = bool(self._registry.get("is_synthetic", True))
        top_c = list(self._registry.get("top_feature_importance", []))[:5]
        est_preps = df["estimated_prep_mins"].to_numpy(dtype=float)

        total_ms = round((time.perf_counter() - t0) * 1000.0, 4)
        per_ms = round(total_ms / n, 4)
        self.latencies_ms.append(total_ms)

        results: list[ETAPredictionResult] = []
        for i in range(n):
            raw_eta = float(raw_etas[i])
            src = base_source
            if not math.isfinite(raw_eta):
                raw_eta = rule_etas[i]
                src = "RULE_BASED_FALLBACK"
                self.fallback_count += 1

            pred_eta = round(max(2.0, min(240.0, raw_eta)), 2)
            low_eta = round(max(2.0, pred_eta - hw), 2)
            high_eta = round(min(240.0, pred_eta + hw), 2)
            raw_prep = float(raw_preps[i])
            pred_prep = round(max(1.0, min(180.0, raw_prep if math.isfinite(raw_prep) else float(est_preps[i]))), 2)
            d_prob = round(float(delay_probs[i]), 4)
            r_label = "HIGH" if d_prob >= max(0.75, th) else ("MEDIUM" if d_prob >= th else "LOW")
            self.predicted_etas.append(pred_eta)

            results.append(
                ETAPredictionResult(
                    predicted_eta_mins=pred_eta,
                    eta_lower_mins=low_eta,
                    eta_upper_mins=high_eta,
                    predicted_prep_mins=pred_prep,
                    delay_risk_prob=d_prob,
                    delay_risk_label=r_label,
                    rule_based_eta_mins=rule_etas[i],
                    prediction_source=src,
                    model_version=ver,
                    is_synthetic_trained=is_syn,
                    fallback_used=False,
                    latency_ms=per_ms,
                    top_contributors=top_c,
                )
            )
        return results

    def health_summary(self) -> dict[str, Any]:
        loaded = self.load()
        recent_etas = self.predicted_etas[-200:]
        recent_lats = self.latencies_ms[-200:]
        return {
            "model_loaded": loaded,
            "load_error": self._load_error,
            "model_version": self._registry.get("version", "rule_based_v1"),
            "is_synthetic_trained": bool(self._registry.get("is_synthetic", True)),
            "selected_eta_algorithm": self._registry.get("selected_eta_algorithm", "rule_based"),
            "total_predictions": self.total_predictions,
            "fallback_count": self.fallback_count,
            "missing_feature_events": self.missing_feature_events,
            "mean_latency_ms": round(float(np.mean(recent_lats)), 4) if recent_lats else 0.0,
            "rolling_eta_mean_mins": round(float(np.mean(recent_etas)), 2) if recent_etas else 0.0,
            "rolling_eta_std_mins": round(float(np.std(recent_etas)), 2) if len(recent_etas) > 1 else 0.0,
        }


ml_inference_service = MLInferenceService()
