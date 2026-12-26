# Docker Production Architecture

- **Compose Profile:** `docker-compose.zestflow3.prod-check.yml` defines an isolated 3-service stack (`postgres`, `backend`, `frontend`) on a private bridge network `zestflow_internal` with explicit CPU/memory limits and healthchecks.
- **Verified Images:**
  - `zestflow3-backend:p11a` (`470f487cd09a`)
  - `zestflow3-frontend:p11a` (`c5f43bd1f8e2`, `74.9MB`)
- **Validation:** `docker compose -f docker-compose.zestflow3.prod-check.yml config` passed (`COMPOSE_CONFIG_OK`).
