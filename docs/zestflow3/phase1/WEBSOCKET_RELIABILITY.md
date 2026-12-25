# ZestFlow 3.0 — WebSocket Reliability

## Implementation (`backend/services/websocket_manager.py`)

`ConnectionManager` provides:
- **Validation:** Rejects non-finite or non-positive `send_timeout_seconds` (configurable via `WEBSOCKET_SEND_TIMEOUT_SECONDS`, default `0.5s`).
- **Initial snapshot:** `connect(websocket, initial_payload)` sends the initial payload under the bounded deadline and closes/rejects on failure.
- **Per-socket serialization:** Each connected socket has its own `asyncio.Lock` so concurrent broadcasts never interleave writes on the same socket.
- **Concurrent fan-out:** `broadcast()` uses `asyncio.gather()` across all active connections so a slow subscriber does not block healthy peers.
- **Slow-client eviction:** On timeout or send exception, the subscriber is removed from `_locks`, logged (without secrets), and closed with code `1011` under the same bounded timeout.
- **Idempotent disconnect:** Repeated `disconnect()` calls are safe no-ops.

## Automated Tests (`backend/tests/test_websocket_manager.py`)

All 4 unit tests in `test_websocket_manager.py` pass:
1. `test_slow_peer_does_not_delay_healthy_peer_and_is_evicted`
2. `test_overlapping_broadcasts_serialize_per_socket`
3. `test_initial_snapshot_and_idempotent_disconnect`
4. `test_invalid_timeout_is_rejected` (parametrized: `0`, `-1`, `inf`, `nan`)
