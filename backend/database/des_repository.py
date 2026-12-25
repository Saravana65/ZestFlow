"""PostgreSQL repository for Phase 8 DES simulation runs and replayable event logs."""
from __future__ import annotations

import json
from typing import Any, Optional

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine


class DESRepository:
    """Async PostgreSQL repository for des_simulation_runs and des_simulation_events."""

    def __init__(self, engine: AsyncEngine) -> None:
        self._engine = engine

    async def save_run(
        self,
        *,
        run_id: str,
        scenario_id: str,
        strategy: str,
        seed: int,
        config: dict[str, Any],
        metrics: dict[str, Any],
        events: list[dict[str, Any]],
    ) -> None:
        async with self._engine.begin() as conn:
            await conn.execute(
                text(
                    """
                    INSERT INTO des_simulation_runs
                    (run_id, scenario_id, strategy, seed, config_json, metrics_json, result_checksum, is_synthetic)
                    VALUES (:rid, :sc, :st, :sd, :cfg, :met, :chk, true)
                    """
                ),
                {
                    "rid": run_id,
                    "sc": scenario_id,
                    "st": strategy,
                    "sd": int(seed),
                    "cfg": json.dumps(config),
                    "met": json.dumps(metrics),
                    "chk": str(metrics.get("result_checksum", "")),
                },
            )
            if events:
                rows = [
                    {
                        "rid": run_id,
                        "seq": int(ev["seq"]),
                        "ts": float(ev["ts_mins"]),
                        "etype": str(ev["event_type"]),
                        "oid": ev.get("order_id"),
                        "drid": ev.get("rider_id"),
                        "restid": ev.get("restaurant_id"),
                    }
                    for ev in events
                ]
                await conn.execute(
                    text(
                        """
                        INSERT INTO des_simulation_events
                        (run_id, seq, ts_mins, event_type, order_id, rider_id, restaurant_id)
                        VALUES (:rid, :seq, :ts, :etype, :oid, :drid, :restid)
                        """
                    ),
                    rows,
                )

    async def list_runs(self, limit: int = 20) -> list[dict[str, Any]]:
        async with self._engine.connect() as conn:
            res = await conn.execute(
                text(
                    """
                    SELECT run_id, scenario_id, strategy, seed, metrics_json, result_checksum, is_synthetic, created_at
                    FROM des_simulation_runs
                    ORDER BY created_at DESC
                    LIMIT :lim
                    """
                ),
                {"lim": max(1, min(100, int(limit)))},
            )
            return [
                {
                    "run_id": r[0],
                    "scenario_id": r[1],
                    "strategy": r[2],
                    "seed": int(r[3]),
                    "metrics": json.loads(r[4]),
                    "result_checksum": r[5],
                    "is_synthetic": bool(r[6]),
                    "created_at": r[7].isoformat() if r[7] else None,
                }
                for r in res.fetchall()
            ]

    async def get_run(self, run_id: str) -> Optional[dict[str, Any]]:
        async with self._engine.connect() as conn:
            res = await conn.execute(
                text(
                    """
                    SELECT run_id, scenario_id, strategy, seed, config_json, metrics_json, result_checksum, is_synthetic, created_at
                    FROM des_simulation_runs
                    WHERE run_id = :rid
                    """
                ),
                {"rid": run_id},
            )
            r = res.fetchone()
            if r is None:
                return None
            return {
                "run_id": r[0],
                "scenario_id": r[1],
                "strategy": r[2],
                "seed": int(r[3]),
                "config": json.loads(r[4]),
                "metrics": json.loads(r[5]),
                "result_checksum": r[6],
                "is_synthetic": bool(r[7]),
                "created_at": r[8].isoformat() if r[8] else None,
            }

    async def get_replay_events(
        self,
        run_id: str,
        *,
        offset: int = 0,
        limit: int = 500,
    ) -> tuple[list[dict[str, Any]], int]:
        async with self._engine.connect() as conn:
            cnt_res = await conn.execute(
                text("SELECT COUNT(*) FROM des_simulation_events WHERE run_id = :rid"),
                {"rid": run_id},
            )
            total = int(cnt_res.scalar_one())
            res = await conn.execute(
                text(
                    """
                    SELECT seq, ts_mins, event_type, order_id, rider_id, restaurant_id
                    FROM des_simulation_events
                    WHERE run_id = :rid
                    ORDER BY seq ASC
                    OFFSET :off
                    LIMIT :lim
                    """
                ),
                {"rid": run_id, "off": max(0, int(offset)), "lim": max(1, min(5000, int(limit)))},
            )
            events = [
                {
                    "seq": int(r[0]),
                    "ts_mins": float(r[1]),
                    "event_type": r[2],
                    "order_id": r[3],
                    "rider_id": r[4],
                    "restaurant_id": r[5],
                }
                for r in res.fetchall()
            ]
            return events, total
