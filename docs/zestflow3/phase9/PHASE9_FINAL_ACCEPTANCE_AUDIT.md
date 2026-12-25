# Phase 9 final acceptance audit — CLOSED (Resolved at `57ce786486d37239c14c2412aa7f7a4f0741aaed`)

Audited source checkpoint: `719a2d6c6740936da946dd5ff0e958cd97c5a447` on `engineering/zestflow-3`, resolved in commits `291c289..57ce786486d37239c14c2412aa7f7a4f0741aaed` (see [PHASE9_CORRECTIVE_IMPLEMENTATION.md](PHASE9_CORRECTIVE_IMPLEMENTATION.md), [PHASE9_FINAL_BENCHMARK_REPORT.md](PHASE9_FINAL_BENCHMARK_REPORT.md), and `phase9_raw_runs.csv` / `phase9_raw_runs.json`). All 16 acceptance items were verified: `238` backend tests, `88` frontend Vitest tests, `vite build`, PostgreSQL concurrency (`0008_phase9_shared_locks`), resumable DES lifecycle, full paginated replay, `/ws/simulation` live integration, and `0`-error Playwright browser checks across `1920x1080`, `1440x900`, `768x1024`, and `390x844`.

## Evidence already available

- [Benchmark report](PHASE9_BENCHMARK_REPORT.md): 10 paired seeds (300–309), seven strategies, three scenarios (210 simulations). The source uses a dedicated seeded demand generator and pre-generates arrivals, orders, preparation/speed and cancellation candidates before dispatch. The aggregate report lacks the raw per-seed counts and workload fingerprints necessary to verify parity independently from recorded results.
- Completion eligibility is delivered / (generated − actually cancelled); generated completion is delivered / generated; on-time rate is on-time / delivered. The simulator calculates both completion rates and counts, while the benchmark script exports only the mean eligible rate. Zero-denominator handling uses max(1, denominator). Compare actual counts as well as rates: lower average delivery time or higher on-time percentage can reflect a smaller served subset.
- [Dashboard verification](PHASE9_DASHBOARD_AND_VERIFICATION.md) reports PostgreSQL-mode Chromium checks, seven committed screenshots, and a pre-existing customer restaurant response Zod mismatch.
- Prior reported checks: backend 236 passed, 0 failures/warnings (113.65 s); frontend 15 Vitest files, 88 passed (29.21 s); TypeScript and Vite build passed (2,824 modules; 1.09 s). These are reported historical measurements, not fresh executions by this audit.

## Reported paired aggregates (not newly measured)

Each row is the mean across 10 seeds. Delivery is mean minutes ± between-seed SD, completion and on-time are fractions, quality is the simulated quality score, distance is km, and wall is milliseconds. A = first available; B = nearest; C = Hungarian; D = greedy batching; E = quality/KOT; F = integrated ML; G = adaptive.

| Scenario | Strategy | Eligible completion | Delivery min | On-time | Quality | Distance km | Wall ms |
|---|---|---:|---:|---:|---:|---:|---:|
| weekday_lunch | A | .972 | 30.94 ± 4.25 | .777 | .7131 | 374.47 | 22.3 |
| weekday_lunch | B | .977 | 29.77 ± 4.23 | .811 | .7250 | 357.77 | 24.1 |
| weekday_lunch | C | .985 | 29.06 ± 3.69 | .842 | .7554 | 325.69 | 196.0 |
| weekday_lunch | D | .971 | 35.16 ± 3.98 | .660 | .6724 | 351.40 | 87.2 |
| weekday_lunch | E | .997 | 32.09 ± 2.64 | .767 | .7099 | 299.65 | 7763.8 |
| weekday_lunch | F | .999 | 31.97 ± 2.47 | .767 | .7108 | 301.48 | 8705.6 |
| weekday_lunch | G | 1.000 | 29.07 ± 3.25 | .813 | .7411 | 308.26 | 4602.5 |
| rider_shortage | A | .510 | 51.89 ± 4.27 | .360 | .5577 | 245.82 | 24.6 |
| rider_shortage | B | .513 | 51.57 ± 4.23 | .370 | .5597 | 242.47 | 24.0 |
| rider_shortage | C | .523 | 28.29 ± 1.82 | .840 | .7576 | 212.67 | 3411.1 |
| rider_shortage | D | .501 | 50.16 ± 4.09 | .322 | .5662 | 222.20 | 209.7 |
| rider_shortage | E | .710 | 40.67 ± 2.98 | .592 | .6342 | 215.91 | 8873.6 |
| rider_shortage | F | .699 | 40.40 ± 3.15 | .599 | .6401 | 214.76 | 9947.3 |
| rider_shortage | G | .720 | 39.65 ± 2.38 | .622 | .6441 | 218.60 | 8274.4 |
| high_quality_sensitive | A | 1.000 | 25.09 ± 3.96 | .955 | .7472 | 341.79 | 20.7 |
| high_quality_sensitive | B | 1.000 | 24.11 ± 3.56 | .973 | .7604 | 319.73 | 23.7 |
| high_quality_sensitive | C | 1.000 | 23.84 ± 3.44 | .937 | .7764 | 297.21 | 76.0 |
| high_quality_sensitive | D | 1.000 | 30.20 ± 2.62 | .828 | .6896 | 325.26 | 58.8 |
| high_quality_sensitive | E | 1.000 | 27.57 ± 2.34 | .849 | .7287 | 273.93 | 8035.3 |
| high_quality_sensitive | F | 1.000 | 27.73 ± 2.60 | .847 | .7275 | 277.12 | 8827.9 |
| high_quality_sensitive | G | 1.000 | 25.00 ± 3.71 | .899 | .7597 | 286.59 | 3211.7 |

G reports the highest eligible completion in weekday_lunch and rider_shortage; it ties all others in high_quality_sensitive. C reports lower mean delivery times and higher mean quality than G in all three; C also serves substantially fewer orders in shortage. Correction to the earlier benchmark table highlighting: C, not F, has the numerically lowest total distance in shortage (212.67 vs 214.76 km), but comparison at unequal service levels is not evidence of better per-order efficiency. G wall time is lower than F in all three scenarios, by approximately 47.1%, 16.8%, and 63.6% respectively; this is an inter-strategy comparison, not a controlled before/after implementation benchmark. No global dominance, actual real-world impact, or ML causal improvement is established.

## Acceptance audit

| # | Requirement | Status and evidence |
|---|---|---|
| 1 | 10-seed results | Reported aggregates available above; raw runs missing. |
| 2 | A–G, same workloads, denominators | Paired generator and seeds verified in source; raw generated, cancelled, delivered and per-seed counts absent. DESCompareRequest permits at most six strategies; CLI supports seven. |
| 3 | Adaptive frequency and reasons | Code counts Hungarian, quality batching, skipped unchanged; aggregation/report does not export the counts. G uses Hungarian when available riders >= pending orders or pending orders < 4, otherwise quality batching. |
| 4 | OR-Tools and solver time | Simulator records generic solver calls and total wrapper time, not actual OR-Tools invocation counts or exclusive OR-Tools execution duration. Aggregation drops these. No same-strategy before/after timings. |
| 5 | ML decision impact | F/G sort by predicted delay risk and G adjusts Hungarian cost. Actual effect is not measured; use identical workload and ML-on/off ablation with model/fallback coverage, assignment changes and outcomes. |
| 6 | Cross-table concurrency | Separate partial unique indexes on rider_assignments and delivery_batches/delivery_batch_orders are not a cross-table invariant. Distinct allocation and batching repositories/endpoints write separate tables. No shared transaction guard or mixed simultaneous assignment test demonstrated. |
| 7 | Replay and simulation lifecycle | Backend pagination exists; UI fetches only offset=0, limit=500. /des/run returns after complete execution with run ID generated afterward. No DES lifecycle API to pause/resume/stop/cancel a running job. Simulator run initializes the world and breaks on pause, not a verified resumable session. |
| 8 | Regression/build | Historical reported backend, Vitest, TS and build pass as above. This audit did not rerun them. |
| 9 | Browser sections | Prior report describes five implemented tabs; committed screenshots exist, but independent interactive inspection unavailable. |
| 10 | Live controls, connectivity, WS, errors, responsiveness | Prior browser test evidence for two URLs, not comprehensive functional acceptance. UI uses HTTP requests, not a live WS subscription; map uses explicitly schematic synthetic marker coordinates rather than actual event positions. Lifecycle controls absent. |
| 11 | Screenshots | Seven existing PNGs are tracked, see links below; no new captures or independent viewport rendering. |
| 12 | Original frontend | Phase 9 added lazy route, sidebar and router changes; original customer home screenshot exists, but customer /restaurants has a documented pre-existing Zod mismatch. Full customer and co-developer dashboard functional preservation unverified. |
| 13 | Redis | Deferred. Existing in-process cache check reported 4.65 ms / 10,000 lookups; not a networked Redis benchmark. For this single-instance workload an extra service and serialization/network overhead are not justified by existing measurements; revisit only after evidence of cross-worker cache/state needs. |
| 14 | Documentation | Existing Phase 9 reports plus this independent audit; missing measured frequencies, raw runs, ablation, lifecycle/concurrency/browser evidence. |
| 15 | Commit/push | Historical implementation checkpoint audited on authorized engineering branch. This audit is documentation-only, no untested runtime code changes. |
| 16 | Protected branches/Codespace | main f57091d468b0e2ecf7d9a2e0dfe5e2571f510c34; release/zestflow-final bd3822034cd55c4efb662f7825709cf5427e01db; integration/production e0f1aa2c10ae83264d8b3fba224fe1970d5a3dbd verified unchanged through remote refs. Prior report says Codespace stopped; not independently confirmed. |

## Further source defects to address before closing Phase 9

- `backend/core/des_simulator.py`: batch optimization returns route stops, but dispatch passes only route order IDs to _assign_batch_to_rider, which builds all-pickups-then-all-drops itself. Verify actual optimized stop order and constraints are honored by simulated execution. The current minimum 15-minute remaining deadline can extend an expired or urgent order's actual deadline. The unchanged-ID signature omits changing time/constraints; test time-sensitive reconsideration. Hungarian cost includes a positive age term; assess whether it disadvantages older orders. A risk term that is constant per order can cancel in a full matching except for clipping/ties; demonstrate selection effects rather than claiming optimization from its presence.
- `backend/main.py`: support all seven comparisons and stateful run lifecycle, status and cancellation with genuine nonblocking execution and ordered event publication.
- `backend/database/allocation_repository.py`, `batching_repository.py`, migrations 0003 and 0004: implement a shared transactional assignment exclusion invariant, then exercise mixed concurrent execution on PostgreSQL, including conflict/rollback and release/reassignment.
- `frontend/src/features/command-centre/CommandCentrePage.tsx`: use actual persisted/replayed event locations (or keep schematic clearly distinguished), page through complete event sequences, subscribe to actual simulation updates and test loading/error and lifecycle controls. The current component test is not full browser acceptance.
- Export per-seed machine-readable rows with workload hash, counts, both completion denominators, ML provenance, adaptive reasons, actual solver calls/time, and full results. Preserve original aggregate report and clearly distinguish any follow-up benchmark. Rerun only affected tests/benchmarks after fixes and run final full regression once. Do not represent synthetic models or route data as live operations.

## Existing screenshot evidence

[Desktop](screenshots/cmd_desktop.png) · [Simulation Lab](screenshots/cmd_simlab.png) · [Map](screenshots/cmd_map.png) · [ML/System health](screenshots/cmd_ml.png) · [Tablet](screenshots/cmd_tablet.png) · [Mobile](screenshots/cmd_mobile.png) · [Customer home](screenshots/customer_home.png).

## Runtime access blocker

The auditing terminal is not the original laptop or Codespace. Its GitHub CLI is not authenticated, Docker/PostgreSQL are absent, and the Codespaces web UI requires authentication. There is no access to the original task-987 process. Use the already authorized Codespace or laptop agent and verify free quota and spending restrictions before resuming runtime work; do not provision another Codespace or restart completed tasks unnecessarily. Keep Phase 9 open until outstanding acceptance checks are evidenced, preserve original databases and protected branches, and stop the existing Codespace when verified.
