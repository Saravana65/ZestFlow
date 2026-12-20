# ZestFlow — 5-Minute Hackathon Demo Script

**[0:00 – 0:45] Problem & Vision**
- Campus food delivery suffers from fragmented hostel drops, cold meals from long multi-stop detours, missed lunch-break windows, and stale 6-month-old restaurant ratings.
- ZestFlow solves this with **zero paid APIs** (₹0 extra cost): a FastAPI logistics engine, OpenStreetMap/OpenFreeMap/OSRM mapping, and a dual-mode Expo React Native + Web customer app.

**[0:45 – 1:45] Live Customer Journey & Campus Food Pooling**
- Open `https://frontend-mobile-ten.vercel.app`.
- Select **Boys Hostel Gate 2**, open **Mehfil Biryani**, add **Chicken Dum Biryani**.
- Open **Cart** and **Checkout**, show the **CONNECTED** badge and toggle **Campus Pool**.
- Highlight how the backend checks pooling eligibility, rider capacity, and freshness limits before confirming the order (`ORD_...`).

**[1:45 – 2:45] Timely Ordering (Reverse KOT)**
- Show **Schedule Later** in checkout.
- Explain Reverse KOT: working backward from the student's requested lunch-break time using preparation time, rider approach, and transit duration so food arrives fresh instead of sitting on a counter.

**[2:45 – 3:45] Live Tracking (OpenFreeMap + OSRM)**
- Open the live tracking screen for the placed order.
- Show real street geometry in Keesara/Chiryala rendered with MapLibre + OpenFreeMap and OSRM road routing, plus customer-scoped WebSocket updates via one-time grant tokens.

**[3:45 – 4:30] Live-Pulse Reviews & Architecture**
- Show the **Live-Pulse** section (48-hour rolling window, 6-hour half-life exponential decay) so students see how a kitchen is performing *today*.
- Highlight backend protection: `backend/core/` has 0 modifications from the baseline, and all 176 backend + 248 frontend tests pass.

**[4:30 – 5:00] Closing & Impact**
- Verified end-to-end on live Vercel + Render deployment at **₹0 additional API expenditure**.
