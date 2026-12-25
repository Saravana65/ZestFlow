# ZestFlow 3.0 — CORS Security Audit

## Current Configuration (`backend/config.py` & `backend/main.py`)

```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.frontend_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)
```

## Origin Parsing (`_parse_origins`)

- Defaults to explicit local origins: `["http://localhost:5173", "http://127.0.0.1:5173"]`.
- Reads `FRONTEND_ORIGINS` (comma-separated) and appends `DEVELOPMENT_ORIGINS`.
- Explicitly strips and rejects wildcard `"*"` entries so credentialed requests never use an unrestricted origin allowlist.

## Verification

Security and CORS tests pass as part of the 183-test baseline suite (`test_phase9f_security_and_readiness.py`).
