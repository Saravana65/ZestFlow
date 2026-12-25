"""PostgreSQL persistence for Phase 6 food quality profiles and assessments."""
from __future__ import annotations

import uuid
from typing import Any

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from core.freshness_engine import QUALITY_PROFILES, QualityAssessment


class QualityRepository:
    """Persists quality profiles and order quality assessments in PostgreSQL."""

    async def seed_profiles(self, session: AsyncSession) -> int:
        count = 0
        for prof in QUALITY_PROFILES.values():
            await session.execute(
                text(
                    """
                    INSERT INTO food_quality_profiles (
                        category, deterioration_k_per_min, thermal_k_per_min,
                        initial_temp_c, quality_threshold, default_packaging, provenance
                    ) VALUES (:cat, :dk, :tk, :it, :qt, :pkg, :prov)
                    ON CONFLICT (category) DO UPDATE SET
                        deterioration_k_per_min = EXCLUDED.deterioration_k_per_min,
                        thermal_k_per_min = EXCLUDED.thermal_k_per_min,
                        quality_threshold = EXCLUDED.quality_threshold,
                        updated_at = NOW()
                    """
                ),
                {
                    "cat": prof.category,
                    "dk": prof.deterioration_k_per_min,
                    "tk": prof.thermal_k_per_min,
                    "it": prof.initial_temp_c,
                    "qt": prof.quality_threshold,
                    "pkg": prof.default_packaging,
                    "prov": prof.provenance,
                },
            )
            count += 1
        await session.commit()
        return count

    async def save_assessment(self, session: AsyncSession, qa: QualityAssessment) -> str:
        aid = f"qa_{uuid.uuid4().hex[:12]}"
        await session.execute(
            text(
                """
                INSERT INTO order_quality_assessments (
                    assessment_id, order_id, category, model_type, model_version,
                    packaging, quality_at_pickup, quality_at_delivery, quality_loss,
                    threshold_violated, risk_level, estimated_temp_c, temp_is_simulated
                ) VALUES (
                    :aid, :oid, :cat, :mt, :mv, :pkg, :qp, :qd, :ql, :tv, :rl, :tc, :sim
                )
                """
            ),
            {
                "aid": aid,
                "oid": qa.order_id,
                "cat": qa.category,
                "mt": qa.model_type,
                "mv": qa.model_version,
                "pkg": qa.packaging,
                "qp": qa.quality_at_pickup,
                "qd": qa.quality_at_delivery,
                "ql": qa.quality_loss,
                "tv": qa.threshold_violated,
                "rl": qa.risk_level.value,
                "tc": qa.estimated_temp_c,
                "sim": qa.temp_is_simulated,
            },
        )
        await session.commit()
        return aid

    async def list_assessments(self, session: AsyncSession, limit: int = 20) -> list[dict[str, Any]]:
        rows = (
            await session.execute(
                text(
                    """
                    SELECT assessment_id, order_id, category, model_type, model_version,
                           packaging, quality_at_delivery, risk_level, estimated_temp_c,
                           temp_is_simulated, created_at
                    FROM order_quality_assessments
                    ORDER BY created_at DESC
                    LIMIT :lim
                    """
                ),
                {"lim": int(limit)},
            )
        ).mappings().all()
        return [
            {**dict(r), "created_at": r["created_at"].isoformat() if r["created_at"] else None}
            for r in rows
        ]
