# ZestFlow release candidate 2.3.0 (23)

**Restricted local demonstration only.** Tested on Windows with the original engine and a separate SQLite journal. No production order, deployment, APK build, signing operation, paid API or EAS quota use.

## Verified scope

| Phase | Result | Evidence and limits |
| --- | --- | --- |
| 17D Campus Pool | Partial | The engineering API grouped legacy ORD_103 with a pool scenario. Customer v1 exposes neither allocation nor savings. No pool selector, shared route, explicit capacity or discount is claimed in Connected Mode. |
| 17E Timely Ordering | Customer integration blocked | A past target returned 422. An accepted future order ORD_102 reached SCHEDULED_HOLD and authorized cancellation returned 200. The v1 cart accepts IMMEDIATE only. Scheduled pooling is unavailable to customers. |
| 17F Live-Pulse | Read path verified | The app showed insufficient data and later 4.8/5 from a backend score of 4.79 with five eligible simulation reviews. A delivered engineering order rejected another session with 403, accepted the owner with 201 and rejected a repeat with 422. No customer v1 write or eligibility endpoint exists. |
| 17G Tracking | Partial | Private polling of owned orders every six seconds, ETA, pickup and drop markers in the Keesara area, retry and terminal state. The customer API lacks rider coordinates, remaining distance, geometry and scoped sockets. Nine distinct simulated rider positions were observed via the engineering interface during OUT_FOR_DELIVERY on ORD_103. No connected scooter or road route is claimed. |
| 17H Integration | Verified within these limits | The customer created ORD_65e7399822775af9e7551bd9 with two Chicken Dum Biryani portions and one Paneer Dum Biryani, Demo Wallet, ₹727. Edge showed the same ID in Simulation Lab, then OUT_FOR_DELIVERY and DELIVERED through customer polling and history. Another customer's detail returned 404. |
| 17I Deployment | Prepared only | Existing Render health and Vercel root returned 200. The historical endpoints do not establish v1 compatibility. Keep the original Procfile and Vercel deployment unchanged. See README for isolated startup, build and rollback. |
| 17J Android | Export verified | Preserved icon, com.zestflow.campus.mobile and project 5c0881a8-f5a5-477b-a545-962a22ea173d. Existing internal EAS preview profile produces an APK. Physical WebView, TLS connectivity and signing still require verification. |

## Protection and security

The original production baseline was e0f1aa2c10ae83264d8b3fba224fe1970d5a3dbd. Frontend tree c61a25adb7c92531830fbc775f49159bd9c6dde1 is identical. Backend tree 52e49bb3fc1f88459bbc50b1361bf7f27a0f2e9a became 2bbdaf844aa07dc4602ff4fd7b76e089c3f66e3c solely through the pre-existing Phase 17C compatibility layer. Its previously observed remote commit 65ed078 includes opt-in unique order IDs in state_machine.py. Four remaining files were compared byte-for-byte with the Phase 17C checkout and preserved at 3d92e0c. No new protected backend edits, scheduler, algorithms or dashboard changes were made.

The browser uses an HttpOnly same-site session cookie. Native storage uses SecureStore. The customer listener denies global orders, simulation state, pooling queries, scheduling queries, review writes and WebSockets. Customer routes enforce ownership. The private listener must stay isolated. Local processes can reach engineering controls, and there is no production account recovery, anti-abuse layer or distributed transaction across the in-memory engine and SQLite. Interrupted reservations may need reconciliation. Public release is blocked pending authorized server work. Review installed dependency advisories before distribution.

SHA-256 verification covered 842 baseline files. Prior recovery directories were left alone. Original 2.1 APK SHA-256 is 023d330501dd4059f4132872d5afe2c6da5f261d36827f102b6a28b874eb0619. Compare the preview signing SHA-1 with 35:FE:8F:84:FF:58:9B:06:E1:64:7C:2E:B6:03:62:21:FB:64:90:4C before distribution. No signing credentials were inspected. Source and filename scans found no credentials in the publication set. A synthetic test key was checked separately. Local paths were sanitized in the import.

## Commands and results

| Check | Result |
| --- | --- |
| Mobile tsc --noEmit | Exit 0 after fixing a polling callback type |
| Jest --maxWorkers=2 --testTimeout=30000 --ci --silent | Exit 0, 223/223 across 41 suites. Temporary timeout accounts for the baseline cold-render timeout. |
| Expo Doctor | Exit 0, 20/20 |
| Expo export Android and web | Both exit 0. Verification bundles point to localhost, never distribute these as device builds. |
| Dashboard tsc --noEmit, Vite build, Vitest run --maxWorkers=1 | Each exit 0, 88/88 across 15 files. No Playwright test files present in configured tests/e2e directory. |
| Backend offline combined, excluding mock-only AI case | Exit 1, 166 passed and two Phase 10A.5A failures with closed event loops. Reproduced on clean archive. |
| Backend split by process | 164 core + 4 Phase 10A.5A + 1 mocked AI test, all exit 0. No assertions changed. |
| Edge integration | Exit 0 on both connected checkout and launch through location, Demo home, Settings and connected Live-Pulse. |

To reproduce the backend split, use a disposable data directory and run from backend in PowerShell.

```powershell
$env:OFFLINE_DEMO_MODE='true'
python -m pytest -q --tb=short --ignore=tests/test_phase10a5a_pulse_timely_surge.py -k 'not test_scheduled_order_uses_ai_kpt_and_freezes_accepted_profile'
python -m pytest -q --tb=short tests/test_phase10a5a_pulse_timely_surge.py
$env:OFFLINE_DEMO_MODE='false'
python -m pytest -q --tb=short tests/test_ai_integration.py::test_scheduled_order_uses_ai_kpt_and_freezes_accepted_profile
```

## Hackathon walkthrough

1. Launch Demo Mode, choose Central Quad and show the local Campus Pool and Schedule options. Explain that the local catalogue and animations use demo data.
2. In Settings select Connected Mode and open the connected restaurants. Show the restaurant pulse, add two dishes and adjust quantity. Choose a gate and confirm the server quote with a simulated wallet.
3. Open Simulation Lab beside the receipt and match the order ID. Show order state, rider assignment and the selected algorithm. Explain A* travel cost, greedy best-first search during surge and the Dijkstra reference baseline.
4. Use the customer tracking view for markers and ETA. Keep actual simulation telemetry on the engineering side. Follow delivery to completion and check history.
5. Demonstrate pooling and scheduled holds separately on the trusted engineering side. Use only the owner of a delivered legacy simulation order for a review. Refresh Live-Pulse in the customer app. Do not present these as connected checkout options.
