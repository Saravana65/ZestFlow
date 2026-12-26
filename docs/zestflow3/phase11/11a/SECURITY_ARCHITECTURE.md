# Security Architecture

Phase 11A introduces defense-in-depth across `backend/security/` and `backend/config.py`:
1. **Authentication (`security/auth.py`):** Salted `scrypt` password hashing, standard RFC 7519 HS256 JWT short-lived access tokens (`900s`) and refresh tokens (`604800s`) with `jti` rotation, reuse detection, and logout revocation.
2. **RBAC:** Six explicit roles (`Customer`, `RestaurantOperator`, `DeliveryPartner`, `FleetOperator`, `EngineeringAdmin`, `ReadOnlyAnalyst`) with backend-enforced permissions and cross-account ownership checks.
3. **Rate Limiting (`security/rate_limit.py`):** `RateLimiterBackend` abstraction with `InMemorySlidingWindowRateLimiter` returning HTTP `429` + `Retry-After` (ready for Redis in Phase 11B).
4. **WebSocket Hardening:** Origin validation, JWT role check (`Customer` and `DeliveryPartner` rejected with `1008`), `ws_max_connections=200`, `ws_max_message_bytes=65536` (`1009`), and `close_all()` on shutdown.
5. **Configuration & Observability:** Environment-separated profiles (`development`, `testing`, `staging`, `production`) with fail-fast validation, `X-Correlation-ID`, secret redaction, `/health/live`, `/health/ready`, and RBAC-protected `/metrics`.
