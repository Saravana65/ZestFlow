# ZestFlow — Algorithm Explanation

1. **Freshness-Aware Routing (`A*`, `GBFS`, `Dijkstra`)**:
   - The backend supports switching between `A_STAR` (default active algorithm on `zestflow-customer-18d.onrender.com`), Greedy Best-First Search, and Dijkstra as a baseline inside `backend/core/`.
   - Route evaluation considers travel time and food freshness windows.
2. **Campus Food Pooling**:
   - Groups compatible campus orders heading toward nearby drop gates subject to rider capacity and food freshness constraints.
   - Customer checkout explicitly passes `allow_pool` / `delivery_mode: CAMPUS_POOL`.
3. **Timely Ordering (Reverse KOT)**:
   - Schedules kitchen start time backward from the requested delivery slot using estimated kitchen prep time (KPT), rider approach time, and transit time.
4. **Live-Pulse Reviews**:
   - Uses a rolling **48-hour window** with a **6-hour half-life** exponential time-decay so recent kitchen quality dominates outdated historical averages.
5. **Integrity Verification**:
   - `git diff --stat e0f1aa2..HEAD -- backend/core backend/sim` confirms **0 changes** in `backend/core/` and only the 12-line Phase 20C customer-checkout ID/opt-in patch (`secrets.token_hex(12)`, `allow_pool`) in `backend/sim/state_machine.py`.
