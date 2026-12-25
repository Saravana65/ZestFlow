from __future__ import annotations

import asyncio

import pytest

from services.websocket_manager import ConnectionManager


class Socket:
    def __init__(self, gate=None):
        self.gate = gate
        self.started = asyncio.Event()
        self.received = asyncio.Event()
        self.frames = []
        self.closed = False
        self.writing = False

    async def accept(self):
        pass

    async def send_json(self, payload):
        assert not self.writing, "concurrent write on the same socket"
        self.writing = True
        self.started.set()
        try:
            if self.gate is not None:
                await self.gate.wait()
            self.frames.append(payload)
            self.received.set()
        finally:
            self.writing = False

    async def close(self, *, code):
        assert code == 1011
        self.closed = True


@pytest.mark.asyncio
async def test_slow_peer_does_not_delay_healthy_peer_and_is_evicted():
    manager = ConnectionManager(send_timeout_seconds=0.25)
    slow = Socket(asyncio.Event())
    fast = Socket()
    await manager.connect(slow)
    await manager.connect(fast)
    broadcast = asyncio.create_task(manager.broadcast({"tick": 1}))
    await asyncio.wait_for(slow.started.wait(), 1)
    await asyncio.wait_for(fast.received.wait(), 1)
    assert not slow.frames
    assert fast.frames == [{"tick": 1}]
    await asyncio.wait_for(broadcast, 1)
    assert slow.closed and slow not in manager.active_connections
    await manager.broadcast({"tick": 2})
    assert fast.frames == [{"tick": 1}, {"tick": 2}]


@pytest.mark.asyncio
async def test_overlapping_broadcasts_serialize_per_socket():
    manager = ConnectionManager(send_timeout_seconds=1)
    gate = asyncio.Event()
    socket = Socket(gate)
    await manager.connect(socket)
    first = asyncio.create_task(manager.broadcast({"tick": 1}))
    await socket.started.wait()
    second = asyncio.create_task(manager.broadcast({"tick": 2}))
    await asyncio.sleep(0)
    gate.set()
    await asyncio.gather(first, second)
    assert socket.frames == [{"tick": 1}, {"tick": 2}]


@pytest.mark.asyncio
async def test_initial_snapshot_and_idempotent_disconnect():
    manager = ConnectionManager()
    socket = Socket()
    assert await manager.connect(socket, {"initial": True})
    assert socket.frames == [{"initial": True}]
    manager.disconnect(socket)
    manager.disconnect(socket)
    assert not await manager.send(socket, {"ignored": True})
    assert manager.active_connections == []


@pytest.mark.parametrize("timeout", [0, -1, float("inf"), float("nan")])
def test_invalid_timeout_is_rejected(timeout):
    with pytest.raises(ValueError):
        ConnectionManager(timeout)
