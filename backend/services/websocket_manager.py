"""Bounded, concurrent fan-out for the engineering simulation stream."""
from __future__ import annotations

import asyncio
from collections import deque
import json
import logging
import math
from typing import Any
import uuid

from fastapi import WebSocket

from security.observability import metrics_registry

logger = logging.getLogger("zestflow.websocket")


class ConnectionManager:
    """Send snapshots concurrently, with serialized writes per subscriber.

    A slow or broken client is evicted; healthy clients need not wait their turn.
    A bounded broadcast can still take up to the send deadline (plus bounded
    close cleanup), so this is not a durable event queue or guaranteed delivery.
    """

    def __init__(self, send_timeout_seconds: float = 0.5, max_connections: int = 200) -> None:
        if not math.isfinite(send_timeout_seconds) or send_timeout_seconds <= 0:
            raise ValueError("WebSocket send timeout must be finite and positive")
        self.send_timeout_seconds = send_timeout_seconds
        self.max_connections = max(1, int(max_connections))
        self._locks: dict[WebSocket, asyncio.Lock] = {}
        self.evicted_slow_clients: int = 0
        self.rejected_max_connections: int = 0
        self._redis_service: Any = None
        self._replica_id: str = "replica-local"
        self._pubsub_channel: str = "zf:dev:events:ws"
        self._pubsub_task: asyncio.Task[None] | None = None
        self._seen_event_ids: deque[str] = deque(maxlen=2000)
        self._event_seq: int = 0
        self._replay_ring: deque[dict[str, Any]] = deque(maxlen=200)

    def attach_redis(self, redis_service: Any, replica_id: str, channel: str) -> None:
        self._redis_service = redis_service
        self._replica_id = replica_id
        self._pubsub_channel = channel

    async def start_pubsub_listener(self) -> None:
        if self._redis_service is None or not getattr(self._redis_service, "enabled", False):
            return
        if self._pubsub_task is not None and not self._pubsub_task.done():
            return

        async def _listen() -> None:
            while True:
                client = getattr(self._redis_service, "client", None)
                if client is None:
                    await asyncio.sleep(1.0)
                    continue
                pubsub = client.pubsub()
                try:
                    await pubsub.subscribe(self._pubsub_channel)
                    async for msg in pubsub.listen():
                        if msg.get("type") != "message":
                            continue
                        try:
                            data = json.loads(msg["data"])
                        except Exception:
                            continue
                        if data.get("_origin_replica") == self._replica_id:
                            continue
                        eid = str(data.get("_event_id") or "")
                        if eid and eid in self._seen_event_ids:
                            continue
                        if eid:
                            self._seen_event_ids.append(eid)
                        inner = data.get("payload") if isinstance(data.get("payload"), dict) else data
                        await self._local_broadcast(inner)
                except asyncio.CancelledError:
                    break
                except Exception as exc:
                    logger.warning("Redis Pub/Sub listener error (%s), retrying", type(exc).__name__)
                    await asyncio.sleep(1.0)
                finally:
                    try:
                        await pubsub.aclose()
                    except Exception:
                        pass

        self._pubsub_task = asyncio.create_task(_listen())

    async def stop_pubsub_listener(self) -> None:
        if self._pubsub_task is not None and not self._pubsub_task.done():
            self._pubsub_task.cancel()
            try:
                await self._pubsub_task
            except asyncio.CancelledError:
                pass
        self._pubsub_task = None

    @property
    def active_connections(self) -> list[WebSocket]:
        return list(self._locks)

    async def connect(
        self, websocket: WebSocket, initial_payload: dict[str, Any] | None = None
    ) -> bool:
        if len(self._locks) >= self.max_connections:
            self.rejected_max_connections += 1
            await self._close(websocket)
            return False
        await websocket.accept()
        if initial_payload is not None:
            try:
                await asyncio.wait_for(
                    websocket.send_json(initial_payload), timeout=self.send_timeout_seconds
                )
            except Exception as exc:
                logger.warning("Initial WebSocket snapshot failed (%s)", type(exc).__name__)
                await self._close(websocket)
                return False
        self._locks[websocket] = asyncio.Lock()
        metrics_registry.set_ws_connections(len(self._locks))
        return True

    def disconnect(self, websocket: WebSocket) -> None:
        self._locks.pop(websocket, None)
        metrics_registry.set_ws_connections(len(self._locks))

    async def _close(self, websocket: WebSocket) -> None:
        close = getattr(websocket, "close", None)
        if close is None:
            return
        try:
            await asyncio.wait_for(
                close(code=1011), timeout=self.send_timeout_seconds
            )
        except Exception:
            # An already-disconnected peer or an unresponsive transport needs
            # no further network writes. Never let cleanup stop the engine.
            logger.debug("WebSocket close did not complete")

    async def send(self, websocket: WebSocket, payload: dict[str, Any]) -> bool:
        lock = self._locks.get(websocket)
        if lock is None:
            return False

        async def write() -> bool:
            async with lock:
                if self._locks.get(websocket) is not lock:
                    return False
                await websocket.send_json(payload)
                return True

        try:
            return await asyncio.wait_for(write(), timeout=self.send_timeout_seconds)
        except Exception as exc:
            if self._locks.get(websocket) is lock:
                self.evicted_slow_clients += 1
                self.disconnect(websocket)
                logger.warning("Evicting WebSocket subscriber (%s)", type(exc).__name__)
                await self._close(websocket)
            return False

    async def close_all(self) -> None:
        await self.stop_pubsub_listener()
        for ws in self.active_connections:
            self.disconnect(ws)
            await self._close(ws)

    async def _local_broadcast(self, payload: dict[str, Any]) -> None:
        conns = self.active_connections
        if not conns:
            return
        results = await asyncio.gather(
            *(self.send(connection, payload) for connection in conns)
        )
        sent = sum(1 for ok in results if ok)
        dropped = len(results) - sent
        metrics_registry.record_ws_delivery(sent=sent, dropped=dropped)

    async def broadcast(self, payload: dict[str, Any]) -> None:
        eid = str(uuid.uuid4().hex)
        self._event_seq += 1
        self._seen_event_ids.append(eid)
        self._replay_ring.append({"seq": self._event_seq, "event_id": eid, "payload": payload})
        await self._local_broadcast(payload)
        if self._redis_service is not None and getattr(self._redis_service, "enabled", False):
            envelope = {"_event_id": eid, "_origin_replica": self._replica_id, "payload": payload}
            await self._redis_service.publish_json(self._pubsub_channel, envelope)

    def get_recent_events(self, since_seq: int = 0) -> list[dict[str, Any]]:
        return [item for item in self._replay_ring if item["seq"] > since_seq]
