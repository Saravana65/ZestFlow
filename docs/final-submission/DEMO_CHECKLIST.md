# Recording checklist

## Local setup

Use an isolated shell with production database and credentials absent. Install Python requirements and locked npm dependencies before recording.

```powershell
python -m pip install -r backend/requirements.txt
npm.cmd ci --prefix frontend-mobile
npm.cmd ci --prefix frontend
# Terminal 1, from the repository root
$env:ZESTFLOW_SHARED_DEMO_CHAOS='1'
python docs/benchmarks/shared_demo.py
```

```powershell
# Terminal 2, from the repository root
Set-Location frontend-mobile
$env:CI='1'
$env:EXPO_PUBLIC_ZESTFLOW_BACKEND_URL='http://localhost:8293'
$env:EXPO_PUBLIC_ZESTFLOW_DEFAULT_MODE='connected'
npx.cmd expo start --web --localhost --port 8092 --max-workers 2
```

```powershell
# Terminal 3, from the repository root
Set-Location frontend
$env:VITE_API_BASE_URL='http://localhost:8294'
$env:VITE_WS_URL='ws://localhost:8294/ws/simulation'
npm.cmd run dev -- --host localhost --port 5173 --strictPort
```

Use `CI=1` to avoid Metro watch-mode issues in rehearsal. Wait for the first browser bundle to finish before starting capture. Check [customer health](http://localhost:8293/health) and [engineering health](http://localhost:8294/health). Do not expose either loopback service through a public tunnel.

## Run of show

1. Open [Connected Mode](http://localhost:8092/connected) and the [original dashboard](http://localhost:5173/). Navigate to Simulation Lab on the dashboard.
2. Browse **Mehfil Biryani**, choose **Chicken Dum Biryani**, select **Pack separately**, and choose **Boys Hostel Gate 2**. Apply **STUDENT10**, get a quote and select **Demo Wallet**. The verified one-item total was ₹224.10 after a ₹24.90 discount on ₹249. Confirm the current quote before placing.
3. Read the customer order ID aloud and find the identical ID on the dashboard. Open tracking and Orders. Show the simulated ETA and, when available, rider position. A browser-verifiable run is archived in the [Phase 18G results](../../RELEASE_18G_RESULTS.md).
4. **Isolated pooling only.** Try multiple compatible Campus Pool orders for the same kitchen and gate, close together in simulation time. Verify a shared rider in the engineering snapshot before describing it as pooled. If dispatch takes separate riders, use the historical same-gate result and label it archived evidence.
5. **Isolated scheduling only.** Select a server-provided slot and confirm SCHEDULED_HOLD. Show Reverse KOT on the dashboard. To record execution rather than acceptance, wait for the trigger and observe the state transition. Cancel a separate scheduled order while eligible to show the permitted operation.
6. **Isolated disruption only.** Enable local chaos at startup and use Simulation Lab to inject traffic and a kitchen delay against a test order. Capture before/after ETA and the actual state. At four or more active zone orders, inspect the selector and executed order labels. Claim the switch only if observed.
7. **Isolated review only.** Wait for an eligible delivered order, submit a review and show the restaurant Live-Pulse score or insufficient-data status. For explanatory fixtures, use the documented synthetic Live-Pulse showcase.
8. Rehearse camera switching and stop the disposable simulator after recording. Use [verified figures](ENGINEERING_RESULTS.md) for exact synthetic values.

The complete recording is on HOLD until steps 4–7 are replayed on the candidate and the remaining Vite regression gate is addressed. The synchronized checkout in steps 1–3 is already verified. Hosted URLs below are useful for independent product previews and do not share simulation state.

| Hosted entry | Purpose |
|---|---|
| [Connected customer](https://frontend-mobile-ten.vercel.app/) | Customer preview |
| [Static Demo Mode](https://zestflow-campus-web-18d.vercel.app/) | Fixture-only walkthrough |
| [Original engineering site](https://zestflow-frontend-lovat.vercel.app/) | Independent dashboard |
