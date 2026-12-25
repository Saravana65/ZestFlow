"""Bounded, concurrent fan-out for the engineering simulation stream."""
from __future__ import annotations

import asyncio
import logging
import math
from typing import Any

from fastapi import WebSocket

logger = logging.getLogger("zestflow.websocket")


class ConnectionManager:
    """Send snapshots concurrently, with serialized writes per subscriber.

    A slow or broken client is evicted; healthy clients need not wait their turn.
    A bounded broadcast can still take up to the send deadline (plus bounded
    close cleanup), so this is not a durable event queue or guaranteed delivery.
    """

    def __init__(self, send_timeout_seconds: float = 0.5) -> None:
        if not math.isfinite(send_timeout_seconds) or send_timeout_seconds <= 0:
            raise ValueError("WebSocket send timeout must be finite and positive")
        self.send_timeout_seconds = send_timeout_seconds
        self._locks: dict[WebSocket, asyncio.Lock] = {}

    @property
    def active_connections(self) -> list[WebSocket]:
        return list(self._locks)

    async def connect(
        self, websocket: WebSocket, initial_payload: dict[str, Any] | None = None
    ) -> bool:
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
        return True

    def disconnect(self, websocket: WebSocket) -> None:
        self._locks.pop(websocket, None)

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
                self.disconnect(websocket)
                logger.warning("Evicting WebSocket subscriber (%s)", type(exc).__name__)
                await self._close(websocket)
            return False

    async def broadcast(self, payload: dict[str, Any]) -> None:
        await asyncio.gather(
            *(self.send(connection, payload) for connection in self.active_connections)
        )
