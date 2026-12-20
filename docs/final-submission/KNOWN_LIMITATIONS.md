# Known limitations and release gate

- **HOLD for the complete recording.** The final candidate browser verified a synchronized order, scoped tracking and history. Connected pool assignment, Reverse KOT dispatch, traffic and kitchen delay effects, and delivered-order Live-Pulse were not replayed end to end on that release. The historical benchmark browser trace provides separate exercised evidence.
- The original Vite suite passed 87 of 88 tests. The storefront discovery test missed the expected restaurant. Expo Doctor could not complete its remote schema check because TLS failed. Mobile production audit reported 20 moderate advisories. See [Phase 18G results](../../RELEASE_18G_RESULTS.md).
- Shared state is verified on local loopback. Public Render services retain independent engines. A single HTTP health response does not establish cold-start recovery. Ephemeral cloud storage may lose records on restart.
- Pooling preference does not guarantee assignment. Simulated cost is not a payment or rider earnings measure. The mixed-temperature case showed a freshness violation.
- The search benchmark uses one directed, reachable graph and its runtime is host-dependent. Scheduling covers two distinct controlled cases. Three identical replays are reproducibility checks rather than independent trials.
- Rider positions are simulation data. External maps and routing may be unavailable. Review measurements use synthetic ratings, and scores are sensitive to the 48-hour cutoff and small samples.
