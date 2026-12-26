# Kubernetes Security Report

- **Pod & Container Hardening:**
  - `automountServiceAccountToken: false` on `ServiceAccount/zestflow3-app`.
  - Backend: `runAsNonRoot: true`, `runAsUser: 10001`, `allowPrivilegeEscalation: false`, `capabilities.drop: ["ALL"]`.
  - Frontend: `runAsNonRoot: true`, `runAsUser: 101`, `allowPrivilegeEscalation: false`, `capabilities.drop: ["ALL"]`.
- **Network Isolation:** PostgreSQL and Redis are `ClusterIP` only (never exposed via Ingress or LoadBalancer).
- **Limitation:** `readOnlyRootFilesystem` is not set to `true` on backend because Python/Uvicorn temp files use `/app/data` and `/tmp`; emptyDir mounts can enforce this in Phase 11D if needed.
