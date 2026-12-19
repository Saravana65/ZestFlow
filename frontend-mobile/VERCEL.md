# Deploying the ZestFlow customer preview

[Live Demo Mode](https://zestflow-campus-web-18d.vercel.app) | [Vercel project](https://vercel.com/saravana65s-projects/zestflow-campus-web-18d)

Leave the existing dashboard project on its Vite root, frontend. The mobile project uses Expo Router, Metro and React Native Web. Vite entry files, VITE_* settings and copying the app folder into the dashboard are unnecessary.

## Clean build and local check

From the repository root on integration/zestflow2, with Node 24 and npm 11 installed, run

```sh
cd frontend-mobile
npm ci
npx expo export --platform web
node scripts/prepare-web.cjs
node scripts/serve-web.cjs
```

Open http://127.0.0.1:4186 and refresh /home and /showcase/tracking-demo. This uses the production bundle in dist and the committed response headers. The demo does not need a running backend. Use a fictional campus location. Avoid real personal or payment information. Site data persists in browser storage. For a clean rehearsal use a new browser profile.

## Connected web deployment

[Connected checkout](https://frontend-mobile-ten.vercel.app/connected) uses the frontend-mobile project under saravana65s-projects. Leave the Vite dashboard and its Render service unchanged. Run the following from frontend-mobile on integration/zestflow2. Check .vercel/project.json before deploying. A branch push alone does not update these sites.

```sh
npx vercel login
npx vercel link --scope saravana65s-projects --project frontend-mobile
npx vercel deploy --prod --scope saravana65s-projects
```

The Vercel project needs the following public build variables. Rebuild after any change. The production origin alone is allowed. Arbitrary preview domains cannot use the service.

```ini
EXPO_PUBLIC_ZESTFLOW_DEFAULT_MODE=connected
EXPO_PUBLIC_ZESTFLOW_BACKEND_URL=https://zestflow-customer-18d.onrender.com
```

Keep this URL aligned with apiConfig.ts and the proxy and CSP in vercel.json. Never embed admin keys. The previous URL selected the engineering deployment on integration/production. Its catalogue had five restaurants, but CORS blocked browser reads and it lacked the customer order API. The client also refuses writes to that hostname.

## Render customer service

Use the existing free zestflow-customer-18d service, backend root, integration/zestflow2, manual deploy, health path /health. Build with `pip install -r requirements.txt` and run `uvicorn customer_web:customer_app --host 0.0.0.0 --port $PORT --workers 1 --no-access-log`. Avoid the root disk blueprint. Set

```ini
FRONTEND_ORIGINS=https://frontend-mobile-ten.vercel.app
CHAOS_ENABLED=false
OFFLINE_DEMO_MODE=false
OSRM_URL=https://frontend-mobile-ten.vercel.app/campus
```

The catalogue is application data. SQLite stores sessions, quotes, submission keys and receipts. Vercel proxies /v1/customer for a first-party strict HttpOnly cookie. WSS uses a one-time grant. Catalogue reads go directly to Render. Direct OSRM connections failed from Render. api/campus.js limits coordinates to the campus area and requests OSRM directions and travel matrices from routing.openstreetmap.de. The engine also needs road-snapped positions and rider waypoints. No synthetic route is returned on failure.

On startup, allow time for Render to wake. Reads have bounded retries. A submission retry uses the same saved key. Only a known pre-dispatch provider failure releases the reservation on 503. Check Orders before repeating a purchase. A missing or expired quote needs a fresh quote.

This is a hackathon simulator. No real payments. Free Render storage is ephemeral. Sleep, restarts and deployments can erase sessions, order history and deduplication state. Use durable storage, rate limiting and a production routing agreement before handling real orders. The single worker holds simulation state and short-lived socket grants.

## Separate static Demo Mode

The zestflow-campus-web-18d Hobby project serves a prepared static export. Keep both public variables unset and publish just dist with SPA routing and response headers, omitting the customer and campus rewrites and all build settings. Use a separate project link. The demo has no backend dependency.

## Browser verification

With Playwright and Edge available, run `node scripts/audit-web.cjs http://127.0.0.1:4186` and `node scripts/smoke-demo.cjs http://127.0.0.1:4186` for the static demo. The asset comparison requires the identical exported dist. For Connected Mode open /connected, select Mehfil Biryani, add two chicken and one paneer biryani, select Boys Hostel Gate 2, request a quote and use Demo Wallet. Verify the receipt in tracking and Orders after reloading. A separate browser profile should see no orders.

For a repeatable live check run `node scripts/smoke-connected.cjs --submit` with Playwright and Edge. This creates one simulator order on the connected site and verifies a socket frame, reload, cookie flags and cross-session denial. No real funds move. The normal entry point prompts for a campus location before opening the shop.
