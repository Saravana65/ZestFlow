# Anonymous ownership

The legacy unsigned X-Customer-Session remains a compatibility feature only. V1 uses a random 256-bit capability. SQLite stores its SHA-256 digest and a seven-day expiry. Web uses an HttpOnly SameSite Strict cookie with Secure under HTTPS. Native uses Expo SecureStore and bearer authorization. Clearing storage or expiry loses access. There is no verified account or recovery flow. Use HTTPS beyond loopback.

The customer listener denies global simulation, legacy orders, review writes and sockets. The engineering listener is privileged by network isolation only. Do not expose it publicly. Production requires separate authenticated dashboard access, session revocation, throttling, TLS and retention policies. Future reviews must check session ownership and delivered status. Do not log cookies, bearer tokens or session digests.
