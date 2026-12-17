# ZestFlow — Phase 5 AI Configuration & Cost Protection Guide

## Environment Variables (`backend/.env.example`)

| Variable | Default | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | `""` | Google Gemini API key (keep secret, never commit `.env`) |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Cost-efficient Gemini Flash model identifier |
| `GEMINI_ENABLED` | `false` | Master toggle for live Gemini API calls |
| `GEMINI_SEARCH_GROUNDING_ENABLED` | `false` | Explicit opt-in for Google Search Grounding |
| `AI_ALLOW_PAID_USAGE` | `false` | Prevents selecting non-free-tier models |
| `GEMINI_TIMEOUT_SECONDS` | `20` | Request timeout per Gemini SDK call |
| `GEMINI_MAX_RETRIES` | `2` | Bounded exponential-backoff retries on transient errors |
| `GEMINI_MAX_OUTPUT_TOKENS` | `1024` | Output token cap per generation |
| `AI_MAX_REQUESTS_PER_MINUTE` | `5` | Application-level sliding RPM guardrail |
| `AI_MAX_REQUESTS_PER_DAY` | `50` | Application-level daily request guardrail |
| `AI_MAX_CONCURRENT_REQUESTS` | `2` | Max simultaneous in-flight Gemini calls (`asyncio.Semaphore`) |
| `FOOD_INTELLIGENCE_CACHE_TTL_SECONDS` | `86400` | SQLite food intelligence cache TTL (24h default) |
| `AI_FALLBACK_ENABLED` | `true` | Enables automatic rule-based fallback on quota/error |

## Budget & Safety Guardrails (`backend/core/ai_budget.py`)

- **Cache-First Execution**: Repeated restaurant/dish lookups hit `food_intelligence_cache` in SQLite without spending API quota. Schema version changes (`AI_SCHEMA_VERSION`) invalidate stale entries automatically.
- **No Paid Auto-Upgrade**: If `AI_ALLOW_PAID_USAGE=false`, requesting a paid-only model is blocked rather than billed.
- **Circuit Breaker**: Repeated consecutive provider errors open a 120s cooldown circuit breaker and serve deterministic fallback estimates immediately.
- **Zero-Key Startup**: If `GEMINI_API_KEY` is blank or `GEMINI_ENABLED=false`, FastAPI starts normally and operates using deterministic rule-based category profiles (`RULE_BASED_ESTIMATE`).
