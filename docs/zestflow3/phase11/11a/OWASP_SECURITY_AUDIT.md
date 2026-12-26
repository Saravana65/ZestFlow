# OWASP Security Audit

| OWASP API / App Category | Finding & Affected Module | Severity | Remediation Implemented | Regression Test |
|---|---|---|---|---|
| API1: Broken Object-Level Authorization | Customer order checks lacked JWT entity binding | High | Added `entity_id` ownership verification in `auth_rbac_customer_order_check` (`403` on cross-account) | `test_auth_login_refresh_rotation_logout_and_rbac` |
| API2: Broken Authentication | Engineering/analytics endpoints relied solely on optional `X-Admin-Key` | High | Added scrypt + HS256 JWT `/auth/login`, `/auth/refresh` rotation, `/auth/logout` revocation | `test_auth_login_refresh_rotation_logout_and_rbac` |
| API3/API5: Broken Function-Level Auth | `/metrics` and fleet routes needed role separation | High | Enforced `Role` checks (`Customer` -> `403`, `FleetOperator`/`EngineeringAdmin` -> `200`) | `test_auth_login_refresh_rotation_logout_and_rbac` |
| API4: Unrestricted Resource Consumption | Endpoints lacked rate limiting & WS lacked connection/message bounds | Medium | Added sliding-window `429` limiter, `ws_max_connections=200`, `ws_max_message_bytes=65536` | `test_rate_limiter_returns_429_with_retry_after` |
| API8: Security Misconfiguration | `Dockerfile` ran as root; prod config lacked fail-fast secret checks | Medium | Added `Dockerfile.zestflow3` non-root (`10001`), `validate_production_settings()` | `test_production_config_fails_fast_on_insecure_defaults` |
| SQL Injection (Bandit B608) | `database/cache.py`, `pg_repositories.py`, `spatial_repository.py` interpolate internal table names | Low/Info | Verified all table names come from static internal allow-lists (`CACHE_TABLES`); parameters are bound | Existing PG & cache suites |
