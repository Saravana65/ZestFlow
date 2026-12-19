# Backend integration

The two Render processes each own an engine and their own SQLite files. Shared code and HTTPS do not share memory. The local launcher gives both audiences one engine and one lifecycle. Readiness is available at /health.

The original Vite API client uses an 8-second default in frontend/src/services/apiClient.ts. With source approval, add a readiness request with a cold-start budget, distinguish network errors from invalid responses, and retry bounded GETs on timeouts and 429/503 using Retry-After where available. Keep writes manual and preserve accepted idempotency keys. Use capped reconnect backoff for sockets. A Vite change is unnecessary for the warm loopback demo.
