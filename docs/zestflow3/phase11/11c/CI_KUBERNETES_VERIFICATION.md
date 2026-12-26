# CI Kubernetes Verification

Updated `.github/workflows/zestflow3-ci.yml`:
- Added `helm lint infrastructure/helm/zestflow3` and `helm template zestflow3 infrastructure/helm/zestflow3 -n zestflow3 -f infrastructure/helm/zestflow3/values-test.yaml` validation gates alongside PostgreSQL `16` + PostGIS `3.4`, Redis `7.4.2`, Alembic, `pytest --cov`, `bandit -lll`, `pip-audit`, `npm audit`, Vitest, `tsc --noEmit`, `vite build`, and Docker image builds.
