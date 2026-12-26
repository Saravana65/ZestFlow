# Redis Kubernetes Report

- **Workload:** `Deployment/zestflow3-redis` (`redis:7.4.2-alpine`), `--requirepass`, `--maxmemory 256mb --maxmemory-policy volatile-lru`, `ClusterIP` `zestflow3-redis:6379`.
- **Verification:** Cross-pod rate limiting, ML ETA cache-aside, WebSocket Pub/Sub, and simulation lifecycle commands verified operational; after `kubectl delete pod -l app=zestflow3-redis`, replacement pod came up and `/health/ready` recovered `redis_connected: true`.
- **Limitation:** Single Redis instance is ephemeral cache/coordination; not a multi-node Redis Cluster.
