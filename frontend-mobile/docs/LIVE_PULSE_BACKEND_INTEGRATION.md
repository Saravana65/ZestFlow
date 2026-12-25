# Live-Pulse Backend Integration Plan (Phase 17)

`DemoReviewProvider` (`services/reviewProvider.ts`) will be replaced/augmented by `ZestFlowBackendReviewProvider` in Phase 17.

## Expected Backend Responsibilities

- Server-side delivered-order verification and duplicate-review enforcement.
- Persistent review storage per restaurant branch and food item.
- Backend-authoritative time-decayed Live-Pulse aggregation and tag summaries.

## Data Separation

- Local prototype reviews (`user_local_simulation`) and showcase fixtures (`demo_fixture`) remain strictly separate from backend records until Phase 17 ID mapping.
