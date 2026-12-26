# Phase 11C Regression Report

- **Backend (`pytest -q --cov=core --cov=database`):** **`254 passed, 1 skipped in 197.25s (0:03:17)`**, `0` failures, **`85%` coverage** (`8,367` statements, `1,289` missed).
- **Frontend (`vitest run --run` + `tsc --noEmit` + `vite build`):** **`15` test files, `88 passed in 52.16s`**; `vite build` transformed `2,824` modules in `5.44s`.
- **Kubernetes Multi-Pod Runtime:** All cross-pod Auth, Cache Isolation, Duplicate Sim Prevention, Cross-Pod Pause/Resume/Cancel, Ingress 50/50 Load Balancing, PVC Persistence, Pod Recovery, and Helm Rollback checks passed.
