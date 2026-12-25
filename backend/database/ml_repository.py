"""PostgreSQL repository for Phase 7 ML model registry and prediction logs."""
from __future__ import annotations

import json
from typing import Any, Optional

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine


class MLRepository:
    """Async PostgreSQL repository for ml_model_registry and ml_prediction_logs."""

    def __init__(self, engine: AsyncEngine) -> None:
        self._engine = engine

    async def register_model(
        self,
        *,
        model_id: str,
        model_version: str,
        prediction_task: str,
        algorithm: str,
        dataset_version: str,
        dataset_provenance: str,
        is_synthetic: bool,
        artifact_sha256: str,
        metrics: dict[str, Any],
        is_active: bool = True,
    ) -> None:
        async with self._engine.begin() as conn:
            await conn.execute(
                text(
                    """
                    INSERT INTO ml_model_registry
                    (model_id, model_version, prediction_task, algorithm, dataset_version,
                     dataset_provenance, is_synthetic, artifact_sha256, metrics_json, is_active)
                    VALUES (:mid, :ver, :task, :algo, :dver, :dprov, :syn, :sha, :mjson, :act)
                    ON CONFLICT (model_id) DO UPDATE SET
                        model_version = EXCLUDED.model_version,
                        algorithm = EXCLUDED.algorithm,
                        artifact_sha256 = EXCLUDED.artifact_sha256,
                        metrics_json = EXCLUDED.metrics_json,
                        is_active = EXCLUDED.is_active
                    """
                ),
                {
                    "mid": model_id,
                    "ver": model_version,
                    "task": prediction_task,
                    "algo": algorithm,
                    "dver": dataset_version,
                    "dprov": dataset_provenance,
                    "syn": bool(is_synthetic),
                    "sha": artifact_sha256,
                    "mjson": json.dumps(metrics),
                    "act": bool(is_active),
                },
            )

    async def list_models(self) -> list[dict[str, Any]]:
        async with self._engine.connect() as conn:
            res = await conn.execute(
                text(
                    """
                    SELECT model_id, model_version, prediction_task, algorithm, dataset_version,
                           dataset_provenance, is_synthetic, artifact_sha256, is_active, created_at
                    FROM ml_model_registry
                    ORDER BY created_at DESC
                    """
                )
            )
            return [
                {
                    "model_id": r[0],
                    "model_version": r[1],
                    "prediction_task": r[2],
                    "algorithm": r[3],
                    "dataset_version": r[4],
                    "dataset_provenance": r[5],
                    "is_synthetic": bool(r[6]),
                    "artifact_sha256": r[7],
                    "is_active": bool(r[8]),
                    "created_at": r[9].isoformat() if r[9] else None,
                }
                for r in res.fetchall()
            ]

    async def log_prediction(
        self,
        *,
        order_id: Optional[str],
        model_version: str,
        prediction_source: str,
        predicted_eta_mins: float,
        eta_lower_mins: float,
        eta_upper_mins: float,
        predicted_prep_mins: float,
        delay_risk_prob: float,
        delay_risk_label: str,
        rule_based_eta_mins: float,
        fallback_used: bool,
        latency_ms: float,
        is_synthetic_trained: bool,
    ) -> int:
        async with self._engine.begin() as conn:
            res = await conn.execute(
                text(
                    """
                    INSERT INTO ml_prediction_logs
                    (order_id, model_version, prediction_source, predicted_eta_mins,
                     eta_lower_mins, eta_upper_mins, predicted_prep_mins,
                     delay_risk_prob, delay_risk_label, rule_based_eta_mins,
                     fallback_used, latency_ms, is_synthetic_trained)
                    VALUES (:oid, :ver, :src, :eta, :low, :high, :prep, :dprob, :dlbl, :rule, :fb, :lat, :syn)
                    RETURNING id
                    """
                ),
                {
                    "oid": order_id,
                    "ver": model_version,
                    "src": prediction_source,
                    "eta": float(predicted_eta_mins),
                    "low": float(eta_lower_mins),
                    "high": float(eta_upper_mins),
                    "prep": float(predicted_prep_mins),
                    "dprob": float(delay_risk_prob),
                    "dlbl": delay_risk_label,
                    "rule": float(rule_based_eta_mins),
                    "fb": bool(fallback_used),
                    "lat": float(latency_ms),
                    "syn": bool(is_synthetic_trained),
                },
            )
            return int(res.scalar_one())

    async def list_predictions(self, limit: int = 25) -> list[dict[str, Any]]:
        async with self._engine.connect() as conn:
            res = await conn.execute(
                text(
                    """
                    SELECT id, order_id, model_version, prediction_source, predicted_eta_mins,
                           eta_lower_mins, eta_upper_mins, predicted_prep_mins,
                           delay_risk_prob, delay_risk_label, rule_based_eta_mins,
                           fallback_used, latency_ms, is_synthetic_trained, created_at
                    FROM ml_prediction_logs
                    ORDER BY id DESC
                    LIMIT :lim
                    """
                ),
                {"lim": max(1, min(200, int(limit)))},
            )
            return [
                {
                    "id": int(r[0]),
                    "order_id": r[1],
                    "model_version": r[2],
                    "prediction_source": r[3],
                    "predicted_eta_mins": float(r[4]),
                    "eta_lower_mins": float(r[5]),
                    "eta_upper_mins": float(r[6]),
                    "predicted_prep_mins": float(r[7]),
                    "delay_risk_prob": float(r[8]),
                    "delay_risk_label": r[9],
                    "rule_based_eta_mins": float(r[10]),
                    "fallback_used": bool(r[11]),
                    "latency_ms": float(r[12]),
                    "is_synthetic_trained": bool(r[13]),
                    "created_at": r[14].isoformat() if r[14] else None,
                }
                for r in res.fetchall()
            ]
