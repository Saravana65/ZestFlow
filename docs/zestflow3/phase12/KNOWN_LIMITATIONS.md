# Known Limitations — ZestFlow 3.0

1. **Synthetic Data & Simulation Scope:** ML models (`xgboost`, `random_forest`) and DES benchmarks operate on deterministic synthetic Hyderabad-bounded data rather than live production telemetry.
2. **Service Integration Boundary:** Customer endpoints (`/restaurants`, `/orders`, `/pooling/eligible`, `/scheduling/*`, `/reviews/*`) preserve original hackathon workflows, while `/routing/*`, `/allocation/*`, `/batching/*`, `/quality/*`, `/ml/*`, and `/des/*` are exposed as Fleet Command Centre and simulation services.
3. **Kubernetes Ingress Path Scope:** `infrastructure/helm/zestflow3/templates/ingress.yaml` routes `/health`, `/auth`, `/des`, `/ml`, `/routing`, `/allocation`, `/batching`, `/quality`, `/ws`, and `/metrics` to the backend while `/` serves the SPA; direct browser fetches to `/restaurants` behind Ingress hit the SPA shell.
4. **Upstream Debian OS Findings:** `zestflow3-backend:p11d` has `53` unfixed upstream Debian 13.8 HIGH CVEs (`0` fixable, `0` CRITICAL, `0` Python CVEs).
5. **Render Cold Starts:** Original hackathon Render free-tier backends (`zestflow-backend-cz6m.onrender.com`, `zestflow-customer-18d.onrender.com`) sleep when idle and may time out on initial cold probes, while the three Vercel frontends respond `200 OK`.
6. **Mobile Test Dependencies:** `frontend-mobile/` `node_modules` were not installed locally to keep additional expenditure at ₹0 and preserve local disk space.
