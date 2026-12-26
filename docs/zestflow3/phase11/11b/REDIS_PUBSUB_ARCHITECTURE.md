# Redis Pub/Sub Architecture

- **Implementation:** `ConnectionManager.attach_redis` + `start_pubsub_listener` in `backend/services/websocket_manager.py`.
- **Schema Preservation:** Local WebSocket broadcasts send the exact `SIMULATION_SCHEMA`-compliant `payload`; Redis Pub/Sub wraps `{"_event_id": eid, "_origin_replica": replica_id, "payload": payload}` so cross-replica subscribers unwrap `payload` cleanly.
- **Deduplication & Loop Prevention:** Subscribers skip messages where `_origin_replica == self._replica_id` and track `_seen_event_ids` (`deque(maxlen=2000)`).
- **Replay Distinction:** Redis Pub/Sub is best-effort live fan-out; durable replay remains backed by PostgreSQL (`des_runs` / `des_events`).
