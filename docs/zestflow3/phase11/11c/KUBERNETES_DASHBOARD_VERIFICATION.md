# Kubernetes Dashboard Verification

- Verified `http://127.0.0.1:8080/command-centre` through live Kubernetes Traefik Ingress in headless Chromium Playwright (`1920x1080`, `1440x900`, `768x1024`, `390x844`):
  - `FleetOperator` login succeeded (`FleetOperator • Logout`), `WS: Live`, `DB: PostgreSQL Connected`.
  - `Distributed System Observability` displayed actual Kubernetes pod ID `zestflow3-backend-954c5fcfc-74qmt (318.99s)`, `ok / connected`, `Connected • Distributed`, `9 / 0 / 306`, and `xgboost (zestflow_ml_v1_s42)`.
- **Known Limitation:** Global `SimulationContext` (customer shell banner) attempts `ws://localhost:8000/ws/simulation` when `VITE_API_BASE_URL` is not baked at build time (`12` console connection-refused logs across the 4 pages), while `CommandCentrePage` itself uses port `8080` same-origin cleanly.
