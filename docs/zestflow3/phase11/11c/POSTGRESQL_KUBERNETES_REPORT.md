# PostgreSQL Kubernetes Report

- **Workload:** `StatefulSet/zestflow3-postgres` (`postgis/postgis:16-3.4`), `ClusterIP` `zestflow3-postgres:5432` (never exposed externally).
- **Migrations:** Executed cleanly via `Job/zestflow3-alembic-migrate-1` (`Completed`, `0010_phase11b_distributed_state`).
- **PVC Persistence:** Bound `pvc-005ad540-b299-4c94-a94b-b09674a85333` (`1Gi`, `local-path`). After deleting `pod/zestflow3-postgres-0`, the replacement pod retained `k8s_pvc_check` (`id=1, note=pvc_survived`).
- **Limitation:** Single StatefulSet replica does not provide multi-node PostgreSQL HA.
