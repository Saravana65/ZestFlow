# Persistent Storage Report

- **PVC:** `pgdata-zestflow3-postgres-0` (`Bound`, `1Gi`, `local-path` StorageClass).
- **Durability Test:** Created `k8s_pvc_check` (`id=1, note='pvc_survived'`), deleted `pod/zestflow3-postgres-0`, waited for StatefulSet replacement, and queried `SELECT * FROM k8s_pvc_check` -> returned `(1, 'pvc_survived')`.
- **Protection:** Existing Docker Compose volumes (`zestflow3_pgdata`) were untouched.
