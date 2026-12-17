# Phase 17B — API Foundation, Dual Modes & Customer Sessions

## Overview
Phase 17B establishes a typed, zero-cost API foundation connecting `ZestFlow-Mobile` (ZestFlow 2.2) to the existing `ZestFlow` FastAPI backend (`https://zestflow-backend-cz6m.onrender.com`) without modifying the original repository, backend, or production deployments.

## Implemented Architecture
- **Configuration (`services/api/apiConfig.ts`)**: Reads `EXPO_PUBLIC_ZESTFLOW_BACKEND_URL` and `EXPO_PUBLIC_ZESTFLOW_DEFAULT_MODE` (defaulting to `'demo'`), derives `wss://.../ws/simulation`, and validates URLs.
- **Error Normalization (`services/api/apiErrors.ts`)**: Normalizes `OFFLINE`, `TIMEOUT`, `BACKEND_UNAVAILABLE`, `INVALID_REQUEST`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `INVALID_RESPONSE`, `CONFLICT`, `RATE_LIMITED`, `UNEXPECTED_SERVER_ERROR`, and `ABORTED` into customer-friendly messages without exposing session tokens or raw stack traces.
- **Typed HTTP Client (`services/api/apiClient.ts`)**: Supports timeouts (`12s` standard, `35s` cold-start health check), `AbortSignal` cancellation, in-flight `GET` deduplication, bounded `GET` retries with `Retry-After` respect, and zero automatic retries on `POST` mutations.
- **Customer Session (`services/session/customerSessionService.ts`)**: Generates and persists `sess_<uuid>` in `AsyncStorage`, injects `X-Customer-Session`, and isolates Connected Mode identity from Demo Mode profile data.
- **Dual Operating Modes (`stores/useConnectionStore.ts` + `app/settings/index.tsx`)**: Persists `demo` vs `connected` mode, verifies `/health` schema, and prevents silent fallback to local orders when Connected Mode is active.
