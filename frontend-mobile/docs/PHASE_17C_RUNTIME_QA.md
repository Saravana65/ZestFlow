# Phase 17C runtime QA • 18 December 2026

All order writes went to isolated localhost servers. The engine ran with OFFLINE_DEMO_MODE enabled and the existing free OSRM table integration. SQLite customer journal was data/phase17c.db. No APK build, paid API or production write was initiated.

## Browser evidence

Edge via Playwright loaded localhost:8081/connected and selected Connected Mode. GET /health, /restaurants, /locations and /restaurants/REST_MEHFIL/menu returned 200. Explicit preflight allowed localhost:8081, content-type, authorization, idempotency-key and x-customer-session. A global /orders request returned 403 on port 8173.

The browser selected two Chicken Dum Biryani portions (₹498) and one Paneer Dum Biryani (₹229), Boys Hostel Gate 2 and Demo Wallet. The quote and receipt both totalled ₹727. ORD_0053d4d6572c739b1fce0c53 entered KOT_FIRED_PREPARING. History and details returned 200. Cancellation returned 409. The dashboard subsequently reported DELIVERED.

A second Edge context deliberately discarded a successful POST response. After page reload, Recover returned the identical ORD_b0ba9c27a9c5b84362fa01d7. SQLite showed exactly one row per ID, including the ₹707 API-only replay probe ORD_3845da076aeb2609078f71bb. A separate blocked POST test retained all three portions after reload. Simulation Lab showed the recovered order waiting at the restaurant, one active rider of two and A* Search. Web OpenFreeMap rendered both markers. Physical Android and live rider movement were not verified.

Screenshots in the parent workspace include phase17c-catalogue.png, phase17c-quote.png, phase17c-confirmation.png, phase17c-history.png, phase17c-cancellation.png, phase17c-lost-response.png, phase17c-recovered.png, phase17c-offline.png and phase17c-simulation.png.

## Engineering compatibility

Legacy order ORD_103 returned 201. Scheduled order ORD_104 entered SCHEDULED_HOLD and returned CANCELLED for both authorized cancellation attempts. Pause, start, pooling eligibility and slots with the required restaurant parameter returned 200. A missing restaurant parameter returned 422. No full multi-rider pooling, scheduling UI or customer review lifecycle was tested.

## Baseline and regression

Baseline backend 145/147. Two existing Phase 10A.5A tests failed. Frontend 86/88 initially and 87/88 on rerun. The original navigation test timed out waiting for Order Management even though the live dashboard rendered it. Mobile baseline TypeScript passed and Jest passed 204/205. The default five-second pooling rendering timeout recurred after development (211/212). Targeted pooling, Phase 17B and customer tests passed 18/18 at 30 seconds. Android Metro export succeeded without signing. Expo Doctor could not complete its schema check because the Expo API TLS connection reset. npm reported 22 moderate vulnerabilities during dependency installation. No forced upgrades were attempted.

## Isolation

Production remained e0f1aa2c10ae83264d8b3fba224fe1970d5a3dbd. A separate push of 65ed078 was observed in the integration branch reflog and confirmed remotely. No commit or push command was issued by this implementation session. The latest local tests, schema and gateway changes are outside that commit. Do not treat the remote tip as the tested build.

The final backend suite passed 168 tests under offline fixture mode. The remaining mocked Gemini profile test passed independently with fixture mode disabled. Running it under fixture mode returns DEMO_FIXTURE instead of the required mocked estimate. No live AI credential was supplied.
Final mobile rerun passed all 212 tests across 40 suites using two workers and a temporary 30-second timeout. TypeScript passed after adding the Settings shortcut. The default test timeout remains unchanged.
