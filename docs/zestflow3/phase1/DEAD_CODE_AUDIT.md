# ZestFlow 3.0 — Dead Code & Dependency Audit

## Dependencies (`backend/requirements.txt`)

- `fastapi`, `uvicorn[standard]`, `pydantic`, `python-dotenv`, `tzdata`, `httpx`, `aiosqlite`, `google-genai`, `pytest`, `pytest-asyncio`, `jsonschema`, `psutil`.
- No unused or paid dependencies were added in Phase 1.

## Policy Applied

No existing features, test fixtures, documentation, backups, or compatibility modules were deleted. All files in `backend/core/`, `backend/agents/`, `backend/database/`, `backend/models/`, and `backend/sim/` were preserved intact pending consumer verification in later phases.

## Known Future Cleanup Candidates

- `backend/main.py` (2,239 lines) should be incrementally split into modular routers under `backend/api/` without changing routes or schemas.
- `OnTimeDeliveryPredictor` in `backend/core/delivery_prediction.py` is rule-based; retain as a baseline comparator when Phase 7 introduces trained ML models.
