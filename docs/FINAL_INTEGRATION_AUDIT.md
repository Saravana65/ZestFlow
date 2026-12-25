# Phase 18A integration audit

Baseline d23ca2b on integration/zestflow2. Mobile stabilization commit 1d37b86. Protected files were compared with the Phase 17 release candidate. No production mutation.

## Audit outcome

The restricted customer listener supports catalogue reads, server pricing, immediate standard simulation checkout, order ownership, status, cancellations subject to engine rules and read-only Live-Pulse. The engineering listener owns simulation telemetry and administrative controls. Both views displayed ORD_d9f8a761702af4a146087923. Global simulation data never enters the customer tracking component.

## Resolved issues

- Reject malformed or cross-cart persisted attempts before rendering or replay. Offer explicit discard and access to order history instead of an automatic resubmission.
- Validate positive unit prices, bounded quantities, line arithmetic, fees, discounts, cart identity, accepted total and requested receipt ID. Preserve the submission key until verified success or a definitive rejection.
- Check quote expiry before a new POST. Permit recovery of existing attempts even when the quote subsequently expires.
- Constrain direct screen parameters to valid entry points. Retry the failed menu or detail read. Hide the recovery action while a submission is in flight.
- Restrict plaintext mobile API destinations to local development hosts, reject credentials and URL query strings, and protect the legacy production host from customer writes.

A first browser fault test reloaded while the POST was pending and interrupted both responses. SQLite retained one row. Recovery was exposed too early. The action now waits until the request finishes. A separate final run verified restart and recovery after a lost response.

See [matrix](FEATURE_INTEGRATION_MATRIX.md), [runtime results](END_TO_END_TEST_REPORT.md), [security](SECURITY_AUDIT.md), [protected trees](PROTECTED_FILES_VERIFICATION.md), [release gates](RELEASE_READINESS.md) and [demo](HACKATHON_DEMO_READINESS.md).
