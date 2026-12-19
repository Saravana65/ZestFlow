# Phase 18G verification

## Verified on the merged candidate

- Backend pytest completed with 173 passed and three warnings.
- Mobile TypeScript passed.
- The legacy Vite production build completed with the original dashboard source and local backend URLs.
- The isolated customer receipt, engineering API snapshot and scoped customer WebSocket shared order ORD_5055ba99eb43de2a7d30cb7c. See RELEASE_18G.md.
- A second run verified catalogue search, a scheduled pool preference, discount, packing instructions, note preservation, scheduled cancellation, and ineligible-review denial through the local customer API.
- Customer requests to engineering routes were denied. The engineering listener rejected non-engineering browser origins. Order reads required an owned session.
- Git tree comparisons matched the integration base for backend/core, backend/sim and frontend. The changed-file list has no APK, AAB, signing keystore, or original production configuration.

## Hosted observations

Legacy Render health returned 200 in 27.62 seconds. Customer Render health returned 200 in 22.67 seconds. These probes cannot distinguish cold start from network latency. Vercel's project reports main, no root directory, and dist output. No hosted deployment or project setting was changed.

## Dependency findings

The production npm audit reported 20 moderate advisories for the Expo application and zero for the Vite dashboard. Dependency upgrades and a follow-up compatibility run remain separate from this merge.

The mobile and dashboard verification commands consumed existing locked dependency installations through untracked junctions in the isolated release worktree. The input frontend branch had already completed npm ci and a 240-test Jest run. Those prior results are distinct from the rerun on this release candidate.
