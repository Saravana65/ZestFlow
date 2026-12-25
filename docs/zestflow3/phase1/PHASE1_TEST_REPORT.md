# ZestFlow 3.0 — Phase 1 Test Report

## Backend Test Execution

Command:

```powershell
Set-Location "ZestFlow-3\backend"
python -m pytest -q
```

Result:
- **183 passed, 0 failed, 3 warnings** in `69.98s` (`0:01:09`).

## Warning Breakdown

| # | Location | Type | Cause |
|---|---|---|---|
| 1 | `anyio/pytest_plugin.py:14` | `PytestRemovedIn10Warning` | Third-party `anyio` import of deprecated `_pytest.python.CallSpec2` |
| 2 | `tests/test_environment_integration.py::test_environment_endpoints_and_ws_snapshot_compliance` | `PytestUnhandledThreadExceptionWarning` | `aiosqlite` worker thread `call_soon_threadsafe` after event loop closed |
| 3 | `tests/test_food_intelligence.py::test_food_intelligence_caches_coalesces_and_invalidates_schema` | `PytestUnhandledThreadExceptionWarning` | `aiosqlite` worker thread `call_soon_threadsafe` after event loop closed |

No warnings were suppressed and no tests were modified to hide defects.

## Frontend Verification

In the fresh `ZestFlow-3` worktree, `frontend/node_modules` and `frontend-mobile/node_modules` are not installed; frontend compilation/tests were not executed in this worktree. Original frontend directories and worktrees remain untouched.
