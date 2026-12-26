# Shutdown and Recovery Report

- **Lifespan Cleanup (`backend/main.py`):** On shutdown, FastAPI cancels background simulation/env tasks, awaits `manager.close_all()` (closing all active WebSockets), closes HTTP provider clients, closes SQLite repositories, and disposes `pg_engine_manager`.
- **Graceful Container Termination:** `Dockerfile.zestflow3` configures `--timeout-graceful-shutdown 15`.
- **Durability Honesty:**
  - **Durable across restart:** PostgreSQL orders, assignments, shared locks (`0008`), auth/refresh schema (`0009`), and completed/persisted DES runs.
  - **Non-durable across restart:** In-flight `_ACTIVE_DES_SIMS` memory state and in-memory rate-limit counters (require Phase 11B Redis/external state for mid-run resume across process restarts).
