# ZestFlow — Dynamic Environmental Rerouting

## Overview
`backend/core/rerouting.py` (`DynamicReroutingEngine`) evaluates alternative feasible graph paths when traffic congestion spikes or road closures occur, unifying manual `/chaos/traffic` injections and live/cached `EnvironmentManager` refreshes onto one routing path inside `SimulationEngine._attempt_traffic_reroute`.

## Core Safeguards
1. **Street-Graph Honesty Check:** Rerouting only attempts an alternative path when `graph.street_rerouting_supported` is `True` and `len(node_path) == len(route_coords) >= 2`. Single-corridor OSRM routes explicitly record `no_alternative_available=True`, retain `route_version`, and update segment ETAs honestly rather than fabricating detours.
2. **Stability Cooldown & Improvement Threshold:**
   - Default `cooldown_seconds = 60.0` (`REROUTING_COOLDOWN_SECONDS`) prevents oscillation on noisy feeds.
   - Default `min_improvement_percent = 10.0` (`REROUTING_MIN_IMPROVEMENT_PERCENT`) suppresses trivial switches unless `road_blocked=True`, which bypasses cooldown/threshold immediately for road closures.
3. **No Rider Teleportation & Prefix Preservation:**
   - Rerouting anchors from node `0` while `EN_ROUTE_TO_PICKUP` / `RIDER_WAITING_AT_RESTAURANT`, or from the next downstream node `min(current_seg_idx + 1, len(node_path) - 1)` when `OUT_FOR_DELIVERY`.
   - Already travelled segments (`route_coords[:anchor_idx + 1]`) and `preserved_completed_stops` remain untouched; only the tail suffix is stitched via `graph.stitch_edge_geometry(sr.edges)`.
4. **Algorithm Execution & Monotonic `route_version`:**
   - Delegates suffix search to `AlgorithmDispatcher.route_with_dispatch(...)` (`A_STAR` for `< 4` active zone orders; `GREEDY_BEST_FIRST` with A* fallback for `>= 4`).
   - Increments `route_version` strictly when route geometry genuinely changes; stale chaos/refresh calls carrying an outdated `route_version` are rejected (`HTTP 409`).
5. **Weather & ETA Integration:**
   - Weather uncertainty (`weather_adjustment.uncertainty_factor`) propagates into `SimulationEngine` dynamic ETA recalculation (`DynamicETAEngine.compute_order_eta(..., weather_uncertainty_mins=...)`) without altering the WebSocket snapshot schema.
   - Timely Ordering (`TimelyOrderingEngine`) uses updated transit durations to shift future scheduled `kot_trigger_time` earlier when rain/traffic delays approach, while leaving orders `> 2 hours` ahead unaffected by transient current traffic.
