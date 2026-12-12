# ZestFlow — Technical Interview & Judges' Q&A

1. **Why did you choose this problem?**
   Campus food delivery suffers synchronized lunch/dinner spikes at shared gates, causing redundant rider trips, cold/melted deliveries, and frozen ETAs during kitchen delays.
2. **How is ZestFlow different from existing food delivery systems?**
   It combines freshness-bounded multi-stop pooling, reverse-scheduled KOT pacing (`SCHEDULED_HOLD`), piecewise dynamic ETAs, and a 48-hour exponential-decay Live-Pulse score in one transparent, reproducible simulator.
3. **Why use A* instead of Dijkstra?**
   Both guarantee optimality with an admissible heuristic ($h(n) = \text{Haversine}(n, \text{goal}) / V_{\max}$), while A* directs expansion toward the destination instead of exploring uniformly in all directions.
4. **Why switch to GBFS during peak demand?**
   At `>= 4` active zone orders, Greedy Best-First Search (`f(n)=h(n)`) expands up to `6.3x` fewer nodes on our 144-node grid (`0.55 ms` vs `4.60 ms`) for fast surge responsiveness, with automatic A* fallback if GBFS produces an infeasible freshness path.
5. **How does pooling protect food freshness?**
   Freshness starts counting at `food_ready_dt`, not just transit start; `MultiStopRouteOptimizer` rejects any candidate pool sequence where any order's predicted delivery exceeds its `freshness_limit_mins`.
6. **What happens when no feasible pool exists?**
   The order is never forced into an unsafe batch — it falls back to a dedicated rider (`is_pooled=false`, e.g., 8-minute ice cream).
7. **How is Timely Ordering calculated?**
   $T_{\text{KOT}} = T_{\text{target}} - (\max(T_{\text{KPT}}, T_{\text{approach}}) + T_{\text{transit}} + T_{\text{handover}} + T_{\text{buffer}})$, overlapping rider approach with kitchen prep.
8. **How do kitchen delays affect scheduling?**
   Delaying a `KOT_FIRED_PREPARING` / `RIDER_WAITING_AT_RESTAURANT` order immediately extends `kpt_remaining_mins`, recalculates `live_eta_mins`, updates schedule revisions, and splits compromised pools onto a fresh rider if another order's freshness would fail.
9. **How does Live-Pulse differ from ordinary ratings?**
   It weights reviews within a 48-hour window by $e^{-\lambda \cdot \text{age}}$ ($H_{1/2}=6\text{h}$) and tracks Kish $n_{\text{eff}}$ confidence rather than masking sudden kitchen regressions behind a stale 4.5 lifetime average.
10. **Which data is real and which is simulated?**
    Nominatim geocoding, OSRM driving geometry/matrices, and Open-Meteo weather observations are real external APIs; rider GPS ticks, kitchen capacities, KPT/freshness heuristics, rain multipliers, and `/chaos/*` events are simulated.
11. **Why use Gemini & what happens if Gemini fails?**
    Gemini (`google-genai`, opt-in) classifies unfamiliar dishes into KPT/freshness estimates and extracts review aspects; if disabled, rate-limited, or offline, ZestFlow falls back deterministically to `food_profile.py` and keyword/negation sentiment (`sentiment.py`).
12. **How do you prevent fabricated reviews?**
    `POST /reviews/submit` requires a per-order HMAC-SHA256 `X-Review-Token` issued only at `DELIVERED`, strips HTML, blocks duplicates in SQLite, and returns `null` / `[]` when no eligible records exist.
13. **How do you measure delivery savings?**
    Using a configurable illustrative cost model (`CostModelConfig`: base dispatch + per-km + per-min) comparing independent single-order trips against approved pooled routes (explicitly not Swiggy's pricing).
14. **Can the application handle concurrent users?**
    Load tests across `10–100` concurrent users completed with `0.0%` errors (`56.26 req/s` at 100 users, `25/25` consistent WebSocket fan-out) on a single worker; horizontal multi-worker scaling would require external Redis/PostgreSQL state.
15. **How could this integrate with actual Swiggy infrastructure?**
    As stateless optimization microservices consuming live restaurant POS prep times, courier telemetry, and PostgreSQL/PostGIS road networks.
16. **What are the current limitations?**
    In-memory single-worker state, lack of a full OSM street-intersection graph for arbitrary mid-route detours without an OSM extract, `MapViewportPanel` pending Person 2's Phase 4 Leaflet rendering, and unverified live Gemini/TomTom calls until keys are supplied.
