# Review Persistence (`stores/useReviewStore.ts`)

- Zustand `persist` store backed by `AsyncStorage` (`zestflow-reviews-storage-v1`, `version: 1`).
- Persists canonical `OrderReviewRecord[]` only (never derived aggregates or fixture data).
- `submitOrderReviews()` awaits `addReviews()` before calling `markOrderReviewed()` on `useOrderStore`.
