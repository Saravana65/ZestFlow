# ZestFlow — Review Data Sources & Authorization

## Three Separated Source Categories

1. **`VERIFIED_SIM_ORDER` (Verified ZestFlow Simulation Orders)**
   - Submitted by simulation/demo participants only **after** an order transitions to `OrderState.DELIVERED`.
   - Enforces unique constraint per `order_id`, rating `[1.0, 5.0]`, text length limits, duplicate-text suppression, rate limiting, and **HMAC-SHA256 order-scoped review tokens** (`X-Review-Token` header or `review_token`).
   - Clearly labelled as verified **ZestFlow simulation order** feedback — NOT real Swiggy customer transactions.
   - Evaluated against `SimulationEngine.sim_clock` (`SIM_CLOCK`).

2. **`EXTERNAL_PUBLIC` (Optional Public Review Grounding)**
   - Gated strictly behind `REVIEW_EXTERNAL_GROUNDING_ENABLED=true`, `GEMINI_ENABLED=true`, and `GEMINI_SEARCH_GROUNDING_ENABLED=true`.
   - Preserves original `created_at` review timestamp, `restaurant_branch_id`, `source_url`, `retrieved_at`, and `verification_status="PUBLIC_EXTERNAL_REVIEW"`.
   - External records without explicit ratings or explicit timestamps are skipped — **never** inferred as recent merely because `retrieved_at` is recent.
   - Zero scraping of restricted Swiggy, Zomato, or Google Maps endpoints; uses `WALL_CLOCK` (`datetime.now(IST_TZ)`).
   - **External Verification Status**: Tested exclusively with mocked providers in Phase 6 (`GEMINI_API_KEY` not configured in local environment). Live external review retrieval remains unverified until authorized with a key and grounding quota.

3. **`DEMO_FIXTURE` (Explicit Demonstration Data)**
   - Isolated via `is_demo = 1` in SQLite and excluded by default (`REVIEW_DEMO_MODE=false`, `include_demo=false`).
   - Used solely for offline demos, benchmarks, and automated unit tests — never mixed into production queries or presented as real customer feedback.

## Operational Telemetry Separation (`order_telemetry`)

Completed delivery telemetry (`estimated_kpt_mins`, `actual_kpt_mins`, `kitchen_delay_mins`, `freshness_violated`, `pooling_delay_mins`, `scheduled_on_time`) is stored in a dedicated `order_telemetry` table and exposed via `operational_reliability` (`data_source="SIMULATION_OPERATIONAL_TELEMETRY"`) for Phase 7 Timely Ordering preparation — **never** converted into fake customer ratings or review text.
