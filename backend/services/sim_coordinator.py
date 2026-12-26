"""Distributed simulation job coordination across backend replicas (PostgreSQL + Redis)."""
from __future__ import annotations

import asyncio
import json
import time
from typing import Any, Optional
import uuid

from sqlalchemy import text


class SimCoordinator:
    """Coordinates simulation run ownership, leases, status, and cross-instance lifecycle commands."""

    def __init__(self, *, replica_id: str, redis_service: Any = None, pg_engine_manager: Any = None) -> None:
        self.replica_id = replica_id
        self.redis = redis_service
        self.pg = pg_engine_manager

    async def register_job(
        self,
        *,
        run_id: str,
        scenario_id: str,
        strategy: str,
        seed: int,
        status: str = "RUNNING",
        idempotency_key: Optional[str] = None,
        lease_seconds: int = 300,
    ) -> dict[str, Any]:
        now_ts = int(time.time())
        lease_exp = now_ts + lease_seconds
        if self.pg is not None:
            async with self.pg.session_factory() as session:
                if idempotency_key:
                    existing = await session.execute(
                        text("SELECT run_id, status, owner_replica FROM zf_sim_jobs WHERE idempotency_key = :ik"),
                        {"ik": idempotency_key},
                    )
                    row = existing.mappings().first()
                    if row:
                        return {"run_id": row["run_id"], "status": row["status"], "owner_replica": row["owner_replica"], "deduplicated": True}
                await session.execute(
                    text(
                        """
                        INSERT INTO zf_sim_jobs (run_id, idempotency_key, scenario_id, strategy, seed, status, owner_replica, lease_expires_at)
                        VALUES (:run_id, :ik, :scenario_id, :strategy, :seed, :status, :owner, :lease_exp)
                        ON CONFLICT (run_id) DO UPDATE SET
                            status = EXCLUDED.status,
                            owner_replica = EXCLUDED.owner_replica,
                            lease_expires_at = EXCLUDED.lease_expires_at,
                            updated_at = NOW()
                        """
                    ),
                    {
                        "run_id": run_id,
                        "ik": idempotency_key,
                        "scenario_id": scenario_id,
                        "strategy": strategy,
                        "seed": seed,
                        "status": status,
                        "owner": self.replica_id,
                        "lease_exp": lease_exp,
                    },
                )
                await session.commit()

        if self.redis is not None and self.redis.enabled and self.redis.client is not None:
            try:
                skey = self.redis.key("sim", run_id, "state")
                await self.redis.client.hset(
                    skey,
                    mapping={
                        "run_id": run_id,
                        "scenario_id": scenario_id,
                        "strategy": strategy,
                        "status": status,
                        "owner_replica": self.replica_id,
                        "lease_expires_at": str(lease_exp),
                    },
                )
                await self.redis.client.expire(skey, lease_seconds * 2)
            except Exception:
                pass
        return {"run_id": run_id, "status": status, "owner_replica": self.replica_id, "deduplicated": False}

    async def update_status(self, run_id: str, status: str, *, checkpoint: Optional[dict[str, Any]] = None) -> None:
        if self.pg is not None:
            async with self.pg.session_factory() as session:
                await session.execute(
                    text(
                        """
                        UPDATE zf_sim_jobs
                        SET status = :status, checkpoint_json = COALESCE(:cp, checkpoint_json), updated_at = NOW()
                        WHERE run_id = :run_id
                        """
                    ),
                    {"run_id": run_id, "status": status, "cp": json.dumps(checkpoint) if checkpoint else None},
                )
                await session.commit()
        if self.redis is not None and self.redis.enabled and self.redis.client is not None:
            try:
                await self.redis.client.hset(self.redis.key("sim", run_id, "state"), mapping={"status": status})
            except Exception:
                pass

    async def get_status(self, run_id: str) -> Optional[dict[str, Any]]:
        if self.redis is not None and self.redis.enabled and self.redis.client is not None:
            try:
                data = await self.redis.client.hgetall(self.redis.key("sim", run_id, "state"))
                if data:
                    return dict(data)
            except Exception:
                pass
        if self.pg is not None:
            async with self.pg.session_factory() as session:
                res = await session.execute(
                    text("SELECT run_id, scenario_id, strategy, status, owner_replica, lease_expires_at FROM zf_sim_jobs WHERE run_id = :rid"),
                    {"rid": run_id},
                )
                row = res.mappings().first()
                if row:
                    return dict(row)
        return None

    async def publish_lifecycle_command(self, run_id: str, command: str) -> bool:
        if self.redis is None or not self.redis.enabled:
            return False
        channel = self.redis.key("events", "sim_ctrl")
        return await self.redis.publish_json(channel, {"run_id": run_id, "command": command, "source_replica": self.replica_id})

    async def send_lifecycle_command(self, run_id: str, command: str, *, timeout_seconds: float = 3.0) -> Optional[dict[str, Any]]:
        """Send a durable cross-replica lifecycle command and await owner ACK."""
        if self.redis is None or not self.redis.enabled or self.redis.client is None:
            return None
        cmd_id = uuid.uuid4().hex[:12]
        cmd_key = self.redis.key("sim", run_id, f"cmd:{cmd_id}")
        ack_key = self.redis.key("sim", run_id, f"ack:{cmd_id}")
        payload = {"cmd_id": cmd_id, "run_id": run_id, "command": command, "source_replica": self.replica_id}
        await self.redis.client.set(cmd_key, json.dumps(payload), ex=60)
        await self.redis.publish_json(self.redis.key("events", "sim_ctrl"), payload)
        deadline = time.monotonic() + timeout_seconds
        while time.monotonic() < deadline:
            raw_ack = await self.redis.client.get(ack_key)
            if raw_ack is not None:
                return json.loads(raw_ack)
            await asyncio.sleep(0.05)
        return None

    async def write_command_ack(self, run_id: str, cmd_id: str, result: dict[str, Any]) -> None:
        if self.redis is None or not self.redis.enabled or self.redis.client is None or not cmd_id:
            return
        ack_key = self.redis.key("sim", run_id, f"ack:{cmd_id}")
        await self.redis.client.set(ack_key, json.dumps(result), ex=60)

    async def expire_stale_jobs(self) -> int:
        """Transition expired RUNNING/PAUSED jobs to INTERRUPTED so abandoned runs do not stay RUNNING."""
        if self.pg is None:
            return 0
        now_ts = int(time.time())
        async with self.pg.session_factory() as session:
            res = await session.execute(
                text(
                    """
                    UPDATE zf_sim_jobs
                    SET status = 'INTERRUPTED', updated_at = NOW()
                    WHERE status IN ('RUNNING', 'PAUSED')
                      AND lease_expires_at IS NOT NULL
                      AND lease_expires_at < :now
                    """
                ),
                {"now": now_ts},
            )
            await session.commit()
            return int(res.rowcount or 0)
