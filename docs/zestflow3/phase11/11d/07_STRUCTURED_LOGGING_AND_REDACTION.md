# Structured JSON Logging & Credential Redaction

Implemented in `backend/security/observability.py` (`StructuredJsonFormatter`, `configure_structured_logging`).

## Features
- Emits UTC ISO-8601 JSON log records with `timestamp`, `level`, `logger`, `message`, `replica_id`, and active OpenTelemetry `trace_id` / `span_id`.
- Redacts sensitive fields matching `(password|secret|token|authorization|api[_-]?key|refresh|cookie|jwt)` to `[REDACTED]`.
- Scrubs inline `Bearer <token>` substrings in log messages to `Bearer [REDACTED]`.
- Verified by `test_structured_json_formatter_redacts_secrets` in `backend/tests/test_phase11d_observability.py`.
