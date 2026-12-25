# Phase 18A runtime and regression report

All orders were simulated on a local copy of the Phase 17C-compatible backend. Edge used the customer site at localhost:8081, customer API at localhost:8173 and original dashboard on localhost:5173 with engineering port 8174. Browser evidence was retained locally, outside Git.

| Journey | Result and evidence |
|---|---|
| Standard immediate | Browser created ORD_d9f8a761702af4a146087923. Two chicken and one paneer biryani, ₹727, Demo Wallet. Dashboard ID matched. |
| Coupon and savings | Demo store integration persisted a CAMPUS50 discount of ₹50 on the customized order. Component tests verified the YAY celebration, zero-savings suppression and reduced motion. No connected tariff. |
| Campus Pool | Demo checkout tests passed. Engineering ORD_104 pooled with a second isolated order and reached DELIVERED. One eligible rider was observed before injecting the second order. |
| Scheduled | A past request returned 422. ORD_103 reached SCHEDULED_HOLD. Original scheduled lifecycle and kitchen capacity tests executed. |
| Scheduled pool | Demo checkout persisted the pooled bill and slot. Engine tests exercised scheduled concurrency and the three-order rider capacity. Customer v1 cannot request this combination. |
| Customization | A double-portion selection on two items retained ₹70 per portion and ₹140 adjustment in the demo receipt. Unsupported customer options rejected in backend tests. |
| Cancellation | ORD_103 cancelled twice with the same CANCELLED result. Connected immediate ORD_758f1d11c4416ee2931c1bca correctly rejected cancellation. |
| Delivery | Customer polling showed preparation, rider waiting, OUT_FOR_DELIVERY and DELIVERED. Engineering reported four distinct simulated rider positions. Route version stayed 1 in this observation. An independent insertion test verified version increment. |
| Reviews | After ORD_104 delivery, engineering review requests returned 403 for a different owner, 201 for the owner and 422 for a duplicate. The customer menu then showed 4.0/5 with one eligible simulation review. Local review tests also covered ownership and persistence failure. |
| Restart and recovery | The browser deliberately lost a successful response and reloaded. The original ID returned on recovery. The SQLite count for ORD_d9f8a761702af4a146087923 was one. Repeated after the UI fix with ORD_758f1d11c4416ee2931c1bca. Damaged cart recovery also passed. |

## Fault injection and transport

Kitchen delay and traffic commands both returned 200. ETA moved from 16.68 to 18.69 minutes after the kitchen event. The browser subsequently showed an updated estimate. It does not render engineering traffic layers. Forced offline status showed the connection warning and recovered automatically. A failed menu returned zero ADD controls and Retry fetched the intended menu. Blocking OpenFreeMap requests showed the text fallback. Retry restored the tiled map and both markers. No evidence that the simulation's route points are genuine road geometry is claimed.

Forced disconnect of the engineering WebSocket produced a replacement connection and six subsequent frames. The customer port denied the global socket. The mobile app does not subscribe to global telemetry. No long-duration heap profiling was performed.

A* optimality against Dijkstra, GBFS surge switching and return, traffic costs, freshness rejection, rider capacity, Reverse KOT timing, route changes, Live-Pulse weighting and the six-hour half-life were exercised by original tests. No engine assertions were edited.

## Command outcomes

- Mobile TypeScript exit 0. Jest with two workers and a temporary 30-second timeout passed 234 tests in 42 suites, exit 0. The original assertions remain. An initial guard rejected fractional epoch seconds; corrected to finite timestamp validation.
- Expo Doctor 20/20 and local Android Metro export both exited 0. Verification bundle uses a localhost development API.
- Backend single-process pytest in offline mode returned 1 with 166 passes and 3 failures. The mocked AI test expected GEMINI_ESTIMATE instead of DEMO_FIXTURE. Two Phase 10A.5A cases hit a closed event loop. Process isolation produced 164 core passes, four Phase 10A.5A passes and one mock-only AI pass with fixture mode off, each exit 0. All 169 cases ran. Do not claim a clean combined run.
- All 43 OpenAPI paths and component schemas matched the checked-in contract. Real health, catalogue, locations, simulation state and pooling eligibility payloads validated against response schemas. Browser CORS and server health passed.
- Browser order, restart, map fault, menu fault and explicit socket reconnection runs exited 0 after correcting the early recovery race. Tests used the original dashboard live; dashboard source was untouched.
