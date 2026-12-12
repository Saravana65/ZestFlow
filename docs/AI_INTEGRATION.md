# ZestFlow — Phase 5 AI Integration Architecture

## Overview

Phase 5 introduces optional **Gemini AI** integration (`google-genai` SDK) to provide autonomous food classification, conservative kitchen preparation time (KPT) estimation, freshness sensitivity profiling, and optional Google Search Grounding—while preserving completely deterministic routing, pooling, and fallback simulation when no API key is present or free quotas are reached.

> **Important Distinction**: All Gemini and rule-based food outputs are explicitly flagged (`is_estimate: true`) and carry full provenance (`WEB_GROUNDED`, `GEMINI_ESTIMATE`, `CACHED_ESTIMATE`, `RULE_BASED_ESTIMATE`, `DEMO_FIXTURE`). They are **never** presented as real restaurant kitchen telemetry or scientifically validated food safety limits.

## SDK & Model Selection

- Uses the official **`google-genai`** Python package (`from google import genai`, `from google.genai import types`), not the legacy `google-generativeai` SDK.
- Configured via `GEMINI_MODEL` (default: `gemini-2.5-flash` when enabled), restricted to free-tier-eligible Flash models unless `AI_ALLOW_PAID_USAGE=true` is explicitly configured.
- All Gemini calls run asynchronously (`client.aio.models.generate_content`) with strict timeouts (`GEMINI_TIMEOUT_SECONDS`), bounded retries (`GEMINI_MAX_RETRIES`), and concurrency limits (`AI_MAX_CONCURRENT_REQUESTS`).

## Pipeline Flow (`POST /orders/create` & `POST /chaos/spawn-pool-order`)

1. Input validated strictly by Pydantic (`CreateOrderRequest` / `SpawnPoolOrderRequest`).
2. Restaurant & campus gate coordinates resolved via Nominatim (`agents/geocoding.py`).
3. Road geometry & travel-time matrix fetched from OSRM (`agents/routing_provider.py`).
4. `FoodIntelligenceAgent` checks SQLite `food_intelligence_cache` keyed by `(restaurant_branch, normalized_dish, location, model_id, prompt_version, schema_version)`.
5. On cache miss, concurrent requests for the same key coalesce via `SQLiteCacheManager.coalesce(...)`.
6. If `GEMINI_ENABLED=true` and `AIBudgetGuard` permits:
   - Optionally runs two-stage `WebGroundingAgent` (only if `GEMINI_SEARCH_GROUNDING_ENABLED=true`) to fetch public context with prompt-injection sanitization and source URL preservation.
   - Invokes `GeminiClientWrapper.generate_structured(..., response_schema=RawGeminiFoodIntelligence)`.
   - Validates min/est/max KPT and category constraints before caching.
7. If AI is disabled, missing API key, rate-limited, circuit-broken, or returns malformed output, falls back cleanly to `build_rule_based_food_intelligence(...)`.
8. `PrepTimeEstimator` calculates deterministic queue, quantity, peak-hour, and chaos-delay adjustments outside Gemini.
9. The validated profile is **frozen** on `OrderRecord` upon order acceptance (`engine.create_order(...)`) so WebSocket ticks and delays never invoke LLM calls.

## Review Grounding Foundation (Phase 5 vs Phase 6)

`agents/review_grounding.py` prepares optional external review extraction distinguishing `PUBLIC_EXTERNAL_REVIEW`, `VERIFIED_ZESTFLOW_ORDER`, `AI_SUMMARY`, and `DEMO_FIXTURE`. Complete Rolling 48-Hour Live-Pulse exponential decay scoring belongs to Phase 6; until verified recent reviews are available, public WebSocket payloads preserve:

```json
{
  "live_pulse_score": null,
  "review_tags": []
}
```
