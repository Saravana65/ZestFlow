# ZestFlow — Reproducible Hackathon Demo Guide (Demos 1–6)

Start the backend (`cd backend && uvicorn main:app --reload --port 8000`) and Person 2's frontend (`cd frontend && npm run dev` at `http://localhost:5173`). Or set `OFFLINE_DEMO_MODE=true` if Wi-Fi is unavailable.

---

## Demo 1: Real-World Immediate Delivery
1. In **Order Management**, keep `Mehfil Biryani` / `Chicken Dum Biryani` / `Hostel Gate 2` / `Immediate` and click **Create Order**.
2. **Expected Result:** `HTTP 201` (`Created ORD_101 (KOT_FIRED_PREPARING)`), Nominatim + OSRM resolve real road coordinates (`route_coords`), rider `R1` moves along segments with live `kpt_remaining_mins` countdown and dynamic `live_eta_mins`.

## Demo 2: Intelligent Food Pooling
1. Submit 3 compatible campus orders (`Mehfil Biryani` to `Hostel Gate 2`, `Girls Hostel Gate`, `Main Academic Block Gate`), or click **Spawn Pool Order**.
2. **Expected Result:** `PoolingEngine` groups compatible orders onto shared riders (`is_pooled=true`), reducing total rider trips and simulated distance (`python -m core.pooling_benchmark` shows `58.69%` distance reduction for 3 nearby gates).

## Demo 3: Timely Ordering
1. Select **Scheduled** in **Order Management** and set `target_time` 45 minutes ahead of `sim_time`.
2. **Expected Result:** Order initializes in `SCHEDULED_HOLD` (`kot_fired=false`) with computed `kot_trigger_time`. Kitchen fires only when `sim_clock >= kot_trigger_time`, dispatching the rider to arrive near food-ready time.

## Demo 4: Traffic & Kitchen Delay
1. In **Chaos Laboratory**, select `R1`, segment `0`, multiplier `3`, and click **Inject Traffic**.
2. Select the active order, delay `5` mins, and click **Apply Kitchen Delay**.
3. **Expected Result:** `live_eta_mins` jumps immediately (no frozen ETA), segment multiplier updates to `3.0`, and `DynamicReroutingEngine` selects an alternative corridor if street-graph connectivity exists.

## Demo 5: Live-Pulse Reviews
1. Advance an immediate order to `DELIVERED`, submit a verified review via `POST /reviews/submit` (with `X-Review-Token`) or run `OFFLINE_DEMO_MODE=true` / `python -m core.review_benchmark`.
2. **Expected Result:** Subsequent orders display `live_pulse_score` (`1.0–5.0`) and evidence-backed `review_tags`; restaurants without eligible records display `Unavailable` (`null`, `[]`) without fabricating scores.

## Demo 6: Demand Surge (`A*` -> `GBFS` + Freshness Protection)
1. Create 3 biryani orders, then create a 4th short-freshness order (`Cream Stone` / `Belgian Chocolate Ice Cream` / `Main Academic Block Gate`, freshness `8m`).
2. **Expected Result:** `active_algorithm` transitions from `A_STAR` to `GREEDY_BEST_FIRST` at `>= 4` active orders, while the 8-minute ice cream order rejects infeasible pooling and dispatches on a dedicated rider (`is_pooled=false`).
