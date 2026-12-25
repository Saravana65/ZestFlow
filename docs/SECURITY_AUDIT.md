# Phase 18A security review

- Read-only Render health returned 200. All writes targeted isolated loopback services. Customer requests to simulation state, global orders, pooling and scheduling returned 403. Missing session returned 401. Another session's order detail returned 404. Customer simulation socket rejected. Customer preflight accepted localhost:8081.
- V1 uses seven-day anonymous capabilities, server-side digest lookup, HttpOnly SameSite cookies on web and SecureStore on native. Browser access must remain same-site, with HTTPS beyond development. No verified account recovery. The legacy engineering listener is privileged by network placement only.
- The mobile client checks cart, quote and receipt consistency. Status retries are bounded per request. Explicit mutation retry reuses the persisted submission key. SQLite enforces uniqueness. AsyncStorage is not a trusted authority for prices or identity.
- Mobile URL checks reject non-local cleartext destinations, credentials, queries and fragments. Environment variants, credentials.json, keystores, packages and local artifacts are ignored. The catalogue exception remains tracked. Pattern scan of mobile source identified one existing synthetic key test fixture. No live credential identified. Pattern scanning is not a guarantee.
- npm audit reported 22 moderate mobile findings and zero high or critical findings. Dashboard audit reported zero. No forced dependency upgrade. Address dependency advisories and repeat the scan before wider distribution.
- Restrict network exposure, implement authenticated engineering authorization and durable transaction reconciliation before production. No new paid infrastructure.

Historical Phase 10 assessment follows.

---

# ZestFlow — Security Audit Report (Phase 10)

## Summary
Static pattern scanning (`sec_scan.py`) and code review across all `backend/*.py` modules confirmed **zero** committed API keys, **zero** `eval`/`exec`/`shell=True` calls, and **100% parameterized SQLite queries**.

## Controls Verified & Hardened
1. **Secrets & Credentials Management:**
   - `GEMINI_API_KEY`, `TOMTOM_API_KEY`, and `ADMIN_API_KEY` are loaded strictly from environment variables / untracked `.env` via `backend/config.py`.
   - `.gitignore` excludes `.env`, `*.db`, `.venv/`, `__pycache__/`, and `node_modules/`.
   - Provider URLs containing keys are redacted via `_redact_url` in `traffic_provider.py` before logging or error reporting.
2. **SQL Injection Prevention:**
   - `SQLiteCacheManager`, `ReviewRepository`, and `ScheduledOrderRepository` use `?` parameter bindings for all user/query inputs; dynamic table selection in `cache.py` uses only the whitelisted `CACHE_TABLES` constant dictionary.
3. **XSS & Untrusted Content Sanitization:**
   - `ReviewIntegrityGuard.validate_and_check_spam` strips HTML/script tags (`<[^>]+>`) alongside length, URL-spam, repetition, and rate-limit checks (`core/review_integrity.py`).
   - `WebGroundingAgent` applies `sanitize_untrusted_text` to external web text to neutralize embedded prompt-injection strings.
4. **CORS & WebSocket Origin Enforcement:**
   - `CORSMiddleware` restricts origins to `settings.frontend_origins` (default `http://localhost:5173`, `http://127.0.0.1:5173`; wildcard `*` stripped in `config.py`).
   - `WS /ws/simulation` rejects mismatched `Origin` headers with WebSocket close code `1008` (`WS_1008_POLICY_VIOLATION`).
5. **DoS, Payload Bounds & Hosted Chaos Controls:**
   - HTTP middleware `_limit_request_body_size` rejects payloads exceeding `MAX_REQUEST_BODY_BYTES` (`262144` bytes default) with `HTTP 413`.
   - `/chaos/*` endpoints enforce `CHAOS_ENABLED` and optional timing-safe `ADMIN_API_KEY` (`X-Admin-Key` via `hmac.compare_digest`), returning `HTTP 403` when restricted.
6. **Review Authorization Integrity:**
   - `POST /reviews/submit` verifies per-order HMAC-SHA256 `X-Review-Token` issued only upon `DELIVERED` transition and blocks duplicate submissions via SQLite unique index `idx_reviews_unique_verified_order`.
