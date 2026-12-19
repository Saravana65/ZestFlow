# Shared simulation

Run `python docs/benchmarks/shared_demo.py` from the integration checkout. The launcher copies backend and contracts into a temporary directory and runs one FastAPI lifespan with two loopback listeners.

| Listener | Scope |
| --- | --- |
| `http://localhost:8293` | Customer catalogue and session-owned checkout |
| `http://localhost:8294` | Engineering simulation API and WebSocket |

Run the following in two other PowerShell terminals from the respective packages after `npm ci`.

```powershell
# frontend-mobile
$env:EXPO_PUBLIC_ZESTFLOW_BACKEND_URL='http://localhost:8293'
$env:EXPO_PUBLIC_ZESTFLOW_DEFAULT_MODE='connected'
npx expo start --web --localhost --port 8092
```

```powershell
# frontend
$env:VITE_API_BASE_URL='http://localhost:8294'
$env:VITE_WS_URL='ws://localhost:8294/ws/simulation'
npm run dev -- --host localhost --port 5173 --strictPort
```

The browser interfaces are at http://localhost:8092 and http://localhost:5173. Keep both APIs on the local machine. The demo uses offline simulator mode and disposable storage. Routing matrix calls can still reach the configured free provider. It uses the backend catalogue and actual checkout handlers. Set `ZESTFLOW_SHARED_DEMO_CHAOS=1` before startup only for a disposable run that requires simulation controls.
