# Distributed Concurrency Report

- **Idempotent Startup Seeding:** `AuthRepository.upsert_user` uses `ON CONFLICT DO NOTHING` so simultaneous `backend-a` and `backend-b` boots never collide on `zf_users_pkey` or `email`.
- **Atomic Refresh Rotation:** `UPDATE zf_refresh_tokens ... WHERE revoked = false RETURNING user_id` prevents concurrent refresh races across replicas.
- **Shared Assignment Locks:** PostgreSQL `0008_phase9_shared_locks` remains authoritative across both replicas; Redis never replaces PostgreSQL transactional invariants.
