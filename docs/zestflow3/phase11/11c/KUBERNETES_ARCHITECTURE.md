# Kubernetes Architecture

- **Namespace:** `zestflow3` (`k3d-zestflow3-dev`).
- **Workloads:**
  - `zestflow3-postgres-0` (`StatefulSet`, `postgis/postgis:16-3.4`, `1Gi` PVC)
  - `zestflow3-redis` (`Deployment`, `redis:7.4.2-alpine`, `--requirepass`)
  - `zestflow3-alembic-migrate-1` (`Job`, runs `alembic upgrade head` once)
  - `zestflow3-backend` (`Deployment`, 2–3 replicas, `zestflow3-backend:p11c`)
  - `zestflow3-frontend` (`Deployment`, 1 replica, `zestflow3-frontend:p11c`)
- **Ingress:** Traefik (`zestflow3-ingress`) routing API/WS paths to `zestflow3-backend:8000` and `/` to `zestflow3-frontend:8080`.
