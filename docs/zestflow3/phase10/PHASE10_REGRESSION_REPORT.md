# Phase 10 Regression Report

## 1. Backend Regression
- Command: `PYTHONPATH=backend pytest -q --cov=core --cov=database`
- Result: **`242 passed in 138.86s (0:02:18)`**, `0` failures, `85%` coverage (`8,264` statements, `1,253` missed).
- Includes new `backend/tests/test_phase10_reliability.py` property-based invariants (routing A*/Dijkstra equivalence, allocation uniqueness, batching precedence/capacity) and fault-injection tests.

## 2. Frontend Regression & Build
- Command: `npm run test` (`vitest run`) -> **`15` test files, `88 passed in 33.67s`**.
- Command: `npx tsc --noEmit && npm run build` -> **`2,824` modules transformed, built in `1.93s`**.
- Original customer frontend and co-developer dashboard preserved without redesign.
