# Known Limitations & Observations

1. **Unfixed Upstream Debian 13.8 OS CVEs:** `zestflow3-backend:p11d` has `53` HIGH Debian 13.8 findings with no vendor-released patches (`--ignore-unfixed` = `0`, `0` CRITICAL, `0` Python CVEs).
2. **Ingress Customer API Paths:** In `p11d_customer_app_1440.png`, `/` rendered with `0` console errors, but `/restaurants` returned the frontend HTML shell (`Invalid JSON response from /restaurants`) because `infrastructure/helm/zestflow3/templates/ingress.yaml` currently routes `/des`, `/auth`, `/metrics`, `/health`, and `/ws` to the backend service rather than `/restaurants` and customer API routes.
3. **Ephemeral Dev Storage:** Prometheus and Jaeger in `observability.yaml` use `emptyDir` / in-memory storage for lightweight Codespaces verification; persistent PVCs should be enabled for production deployments.
4. **Local `k3d` Cleanup:** The `zestflow3-dev` cluster was deleted after verification to preserve Codespaces storage and quota.
