# Browser access

FRONTEND_ORIGINS retains its comma-separated dashboard list and port 5173 defaults. DEVELOPMENT_ORIGINS adds explicitly named local or staging origins. Wildcard entries are discarded. Use same-site HTTPS in staging. Browser requests use credentials for the customer API only. Preflight supports GET and POST with Content-Type, Authorization, Idempotency-Key and X-Customer-Session. Port 8173 checks Origin and denies global APIs and WebSockets independently of CORS. Port 8174 must remain on a private engineering boundary.
