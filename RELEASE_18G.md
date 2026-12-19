# Phase 18G release candidate

## Rehearse locally

Use [the shared launch guide](UNIFIED_ARCHITECTURE.md). Install the Python dependencies from backend/requirements.txt and the locked npm dependencies in each web package. Start the shared simulator first, then Expo with the local customer environment and Vite with the local engineering environment. To exercise chaos controls in a disposable session, set ZESTFLOW_SHARED_DEMO_CHAOS=1 before starting the simulator. Keep the engineering port bound to loopback.

| Surface | Local URL |
| --- | --- |
| Customer | http://localhost:8092 |
| Engineering | http://localhost:5173 |
| Customer health | http://localhost:8293/health |
| Engineering health | http://localhost:8294/health |

Create simulator orders only in this isolated environment. The checkout receipt and engineering dashboard should show the same order ID. Use an eligible campus destination for pooling, select a valid server-provided time slot for Timely Ordering, and compare the state and ETA on both screens. A pooling preference can result in a dedicated assignment if the match is incompatible. Submit Live-Pulse reviews only after eligible delivery.

## Branches and scope

The release combines frontend 5c68f8e and backend 38e2ca3 on integration base a98cea8. Both merges were clean. The local recovery reference recovery/zestflow-pre-18g retains the integration base. The engine, state machine, original frontend, and deployment blueprint have identical Git trees or blobs to the base. This release adds no state-machine changes. The pool eligibility flags already in the integration base filter candidate riders before the original matching algorithm runs.

## Evidence and compatibility

See [the API matrix](API_COMPATIBILITY_MATRIX.md), [security verification](SECURITY_VERIFICATION.md), and [release verification](RELEASE_18G_RESULTS.md). On the merged branch the customer receipt, engineering snapshot and scoped socket matched ORD_5055ba99eb43de2a7d30cb7c. The route matrix provider returned HTTP 200. The scoped event showed RIDER_WAITING_AT_RESTAURANT and an ETA of 16.68 minutes. The test replay kept the same idempotency key to verify one order. A separate scheduled Campus Pool order entered SCHEDULED_HOLD and was then cancelled. Its review was rejected because the order was ineligible.

## Deployment boundary

The approved synchronized environment is local. Existing Vercel production aliases and Render services are separate from the release branch. The public services continue to hold separate engines. A hosted shared release requires a separately approved authenticated engineering boundary, stable customer origin, HTTPS, scoped socket verification and cold-start testing. See [the deployment connection report](RENDER_VERCEL_CONNECTION_REPORT.md).

The local demo uses disposable state and simulation timing. Checkout payment is simulated. Map tracking represents simulated rider data. Render free-tier storage and in-memory grants remain subject to restarts. Never send real payments or publicly tunnel the engineering port.
