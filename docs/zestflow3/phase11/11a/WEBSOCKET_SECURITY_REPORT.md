# WebSocket Security Report

- **Origin Validation:** `/ws/simulation` rejects unauthorized `Origin` headers with `WS_1008_POLICY_VIOLATION`.
- **Role Authorization:** When a JWT is supplied (or `ZESTFLOW_AUTH_ENFORCED=true`), `Customer` and `DeliveryPartner` tokens are rejected with `WS_1008_POLICY_VIOLATION` (`test_websocket_rejects_customer_role_token`).
- **Resource Bounds:** `ws_max_connections=200` in `ConnectionManager`; inbound messages exceeding `ws_max_message_bytes=65536` are closed with `WS_1009_MESSAGE_TOO_BIG`.
- **Slow-Client Eviction & Shutdown:** `send_timeout_seconds=0.5` evicts stalled subscribers (`evicted_slow_clients`), and `await manager.close_all()` runs cleanly during FastAPI lifespan shutdown.
