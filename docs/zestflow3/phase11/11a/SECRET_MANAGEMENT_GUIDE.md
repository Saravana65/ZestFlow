# Secret Management Guide

- **Environment Separation:** `ZESTFLOW_ENV` supports `development`, `testing`, `staging`, and `production` in `backend/config.py`.
- **Fail-Fast Production Validation (`validate_production_settings`):**
  - `ZESTFLOW_DEBUG` must be `false`.
  - `JWT_SECRET_KEY` must be explicitly provided and `>= 32` characters (no `dev-only` string).
  - `ADMIN_API_KEY` must be explicitly provided and `>= 16` characters.
  - Default dev DB credential `zestflow_dev_only_change_me` is rejected in `staging`/`production`.
- **Sanitized Template:** `backend/.env.example` documents all Phase 11A variables with zero real secrets. No `.env` files or tokens are committed.
