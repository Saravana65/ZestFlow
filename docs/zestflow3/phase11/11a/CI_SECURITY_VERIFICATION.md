# CI Security Verification

Updated `.github/workflows/zestflow3-ci.yml`:
- **Least-Privilege Permissions:** `permissions: contents: read`.
- **Pinned Actions:** `actions/checkout@v4`, `actions/setup-python@v5`, `actions/setup-node@v4`.
- **Security & Build Gates:**
  - Alembic `upgrade head` + `pytest -q --cov=core --cov=database` against PostgreSQL `16` + PostGIS `3.4`.
  - `bandit -r core database security main.py config.py -lll -q` (High-severity gate; `0` High issues verified).
  - `pip-audit -r requirements.txt` (`No known vulnerabilities found`).
  - `npm audit --audit-level=high` (`found 0 vulnerabilities`), `npm run test`, `npx tsc --noEmit`, `npm run build`.
  - `docker build` verification for `backend/Dockerfile.zestflow3` and `frontend/Dockerfile.zestflow3`.
