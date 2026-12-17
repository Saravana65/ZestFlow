# Campus Food Pooling Interface

> **Prototype Disclaimer:** Campus Food Pooling in ZestFlow-Mobile is an unofficial hackathon prototype using local deterministic scenarios. No real orders are matched or routed in Phase 10.

## Customer-Facing Components (`components/pooling/`)

- **`CampusPoolDeliveryCard`**: Displays Campus Pool radio option, savings badge (`Save ₹20 (Demo)`), pooled ETA range, simulated pooled fee, and info button (`CampusPoolInfoSheet`).
- **`CampusPoolInfoSheet`**: 5-step student-friendly explanation inside `BottomSheet` with a no-guarantee disclaimer and Continue CTA.
- **`PoolingSavingsBanner`**: Displays `You're saving ₹X with Campus Pool! (Demo)` when `campus_pool` is selected and eligible; hides otherwise.
- **`PoolingETAComparison`**: Compares Standard ETA vs Campus Pool ETA and approximate additional minutes.
- **`PoolingEligibilityMessage`**: Surfaces clear customer-facing messages and a `Review & Confirm Updated Quote` action if a quote changes or expires.
