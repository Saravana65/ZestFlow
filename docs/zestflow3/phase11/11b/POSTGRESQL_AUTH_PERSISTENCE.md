# PostgreSQL Auth Persistence

- **Schema:** Alembic `0009_phase11a_security_auth` + `0010_phase11b_distributed_state` (`zf_revoked_access_tokens`).
- **Atomic Refresh Rotation (`backend/database/auth_repository.py`):** `UPDATE zf_refresh_tokens SET revoked = true, replaced_by = :new_jti WHERE jti = :old_jti AND revoked = false RETURNING user_id`. If 0 rows update and `old_jti` exists, reuse is detected and all refresh tokens for that `user_id` are revoked.
- **Cross-Replica Verification:** Login on `backend-a` -> `/auth/me` on `backend-b` (`200`) -> refresh on `backend-b` (`200`) -> reuse old refresh on `backend-a` (`401`) -> logout on `backend-a` -> `/auth/me` on `backend-b` (`401`).
