# ZestFlow — Demo Rehearsal Guide

## Pre-Recording Checklist (2 Minutes Before Recording)
1. Wake up the free-tier Render backend by opening `https://zestflow-customer-18d.onrender.com/health` until it returns `{"status":"ok", ...}`.
2. Open `https://frontend-mobile-ten.vercel.app` in a fresh browser window (desktop `1440×900` or mobile `393×852`).
3. Verify the homepage banner shows **Connected Mode • ZestFlow Logistics Backend** and **5 restaurants serving Keesara Campus**.
4. Pre-select a campus delivery gate (e.g., **Boys Hostel Gate 2**).

## Rehearsal Flow
1. **Home & Discovery**: Browse the 5 live campus restaurants served by the backend.
2. **Restaurant Menu**: Open **Mehfil Biryani**, add **Chicken Dum Biryani (₹249)**.
3. **Cart & Coupon**: Open **Cart**, verify **Boys Hostel Gate 2**, show **Bill Details** & optional coupons (`STUDENT10` / `CAMPUS50`).
4. **Checkout (Campus Pool & Timely Ordering)**: Proceed to **Checkout**, toggle **Campus Pool**, show **Schedule Later** option, and click **Place Order**.
5. **Order Confirmation**: Show the verified backend order ID (`ORD_...`).
6. **Live Tracking**: Click **Track Order** to show the real **OpenFreeMap / OpenStreetMap + OSRM** road route in Keesara/Chiryala.
7. **Orders History**: Switch to the **Orders** tab to confirm server persistence across refresh.
