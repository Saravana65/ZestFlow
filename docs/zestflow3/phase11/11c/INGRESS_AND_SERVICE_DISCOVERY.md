# Ingress and Service Discovery

- **Ingress:** `ingress.networking.k8s.io/zestflow3-ingress` (`traefik`, `172.19.0.2:80` mapped to `127.0.0.1:8080`).
- **Path Routing:** `/health`, `/auth`, `/des`, `/ml`, `/routing`, `/allocation`, `/batching`, `/quality`, `/ws`, `/metrics` -> `zestflow3-backend:8000`; `/` -> `zestflow3-frontend:8080`.
- **Load Balancing Verified (`phase11c_summary.json`):** 20 consecutive `/health/ready` requests through Ingress distributed **`10` to `zestflow3-backend-954c5fcfc-74qmt`** and **`10` to `zestflow3-backend-954c5fcfc-26hng`** (`50/50` split without session affinity).
