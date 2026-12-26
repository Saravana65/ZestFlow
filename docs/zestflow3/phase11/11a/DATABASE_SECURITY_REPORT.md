# Database Security Report

- **Engine:** PostgreSQL `16.4` + PostGIS `3.4.3`, bound strictly to `127.0.0.1:5433` in local/Codespace Compose (never exposed publicly).
- **Additive Security Schema:** Alembic `0009_phase11a_security_auth` adds `zf_users`, `zf_refresh_tokens` (FK cascade + `revoked`/`replaced_by`), and `zf_audit_logs`.
- **Shared Assignment Locks:** `0008_phase9_shared_locks` prevents cross-table double-booking of riders and orders.
- **No Silent Fallback:** `DATABASE_BACKEND=postgresql` fails explicitly if PostgreSQL is unreachable (`test_phase10_reliability.py`).
- **Production Credential Guard:** `validate_production_settings()` rejects `zestflow_dev_only_change_me` in `staging`/`production`.
