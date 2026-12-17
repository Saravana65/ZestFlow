# Tracking Backend Integration Plan (Phase 17)

`DemoTrackingProvider` (`services/trackingProvider.ts`) will be replaced/augmented by `ZestFlowBackendTrackingProvider` in Phase 17.

## Expected Backend Responsibilities

- Authoritative simulation clock and REST/WebSocket order updates (`/ws/simulation`).
- Backend-computed route geometry, segment traffic multipliers, rider coordinates, and dynamic ETA.
- Authoritative kitchen preparation, freshness remaining, and pooling assignments.

## Local vs Backend Separation

- Mobile prototype orders (`orderSource: 'zestflow_mobile_prototype'`) remain isolated from backend records until Phase 17 introduces explicit restaurant, food item, and campus location ID mapping.
