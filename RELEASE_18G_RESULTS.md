# Phase 18G verification

## Verified on the merged candidate

- Backend pytest completed with 173 passed and three warnings.
- Mobile TypeScript passed. The merged Jest run passed 240 tests across 43 suites.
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

## Browser rehearsal and evidence

After Expo finished warming up, the release browser placed order ORD_7c8aca148f5782d2fca6c687 with packing customization, a delivery note and STUDENT10. The server quoted 22410 paise. The unchanged Vite Simulation Lab displayed the same ID. The browser received its scoped WebSocket event and found the order in history. Its initial state was KOT_FIRED_PREPARING and its initial ETA was 18.85 minutes.

- [Mobile customer confirmation](docs/release-evidence/customer-393.png)
- [Laptop Simulation Lab](docs/release-evidence/dashboard-1440.png)
- [Independent engineering observation of the earlier API test order](docs/release-evidence/dashboard-shared-order-1440.png)

Expo web export completed. The preparation script now accepts Expo's nested dependency asset folder when packages are installed outside the worktree and linked. The local export audit matched all 131 assets byte-for-byte.

## Responsive and failure recovery checks

The prepared export passed 38 routes at 390 and 1440 pixels with no audit failures. On the release viewport matrix, nine routes passed at each of 360x800, 393x851, 430x932, 768x1024, 1280x720, 1366x768, 1440x900, and 1920x1080. The check detects horizontal document overflow and uncaught page errors. Checkout and order history route tests in an empty demo session verify route handling. The browser checkout rehearsal above verifies the populated Connected Mode flow.

The prepared export passed the Demo Mode smoke test for discovery, search, cart, scheduled Campus Pool checkout, tracking, and Live-Pulse. The Connected Mode browser showed Retry after an intentionally blocked local health request. Removing the block and clicking Retry loaded the real backend catalogue. No order mutation was automatically retried. This checks recovery from a failed read. The public health probes do not verify an idle-to-awake hosted cycle.

## Release decision

**HOLD for the complete scripted recording.** The synchronous browser order passed. The Vite suite rerun passed 87 tests and failed one. Its storefront test could not find Mehfil Biryani in the expected discovery view. Original frontend source is identical to the integration base. The browser rehearsal for actual pool assignment, Reverse KOT dispatch, chaos-induced ETA and delivered-order Live-Pulse remains outstanding. Expo Doctor ran 20 checks and could not complete the remote app-config schema check because the TLS connection to the Expo API failed. No real payment or hosted deployment was made. Additional spend was zero.
