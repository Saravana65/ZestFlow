# MongoDB and RabbitMQ Technical Decision Record

## 1. MongoDB Evaluation
- **Candidate Scope:** High-volume GPS telemetry, unstructured operational logs, experimental DES documents.
- **Comparison:** PostgreSQL `16.4` + PostGIS `3.4.3` + `JSONB` + GiST indexing already handles `100,000` spatial rows in `24.545 ms` (`23.054 ms` `EXPLAIN ANALYZE`) and stores DES event logs cleanly.
- **Decision:** **Do not introduce MongoDB.** Adding a second document store increases operational complexity without demonstrated need.

## 2. RabbitMQ Evaluation
- **Candidate Scope:** Async optimization tasks, durable background work queues.
- **Comparison:** Current DES/allocation/batching workloads execute in-process or via PostgreSQL persistence, and Redis (Phase 11B) provides lightweight pub/sub and Streams/queues.
- **Decision:** **Defer RabbitMQ.** Re-evaluate only if multi-minute durable dead-letter optimization pipelines exceed Redis Streams capacity in a future pilot.
