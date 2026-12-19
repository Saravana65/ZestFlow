# Render and Vercel

The existing public dashboard, customer deployment and standalone static demo are separate. Keep their existing production aliases and services. The repository's Render blueprint targets the legacy unrestricted app and includes a disk, so it is unsuitable for the isolated free demo.

The customer Vercel config prepares the Expo export in dist, rewrites scoped customer HTTP paths, permits the named HTTPS/WSS customer host in CSP and has an SPA fallback. HTTPS checkout cookies and socket grants belong to the hosted path. An arbitrary Vercel preview origin requires its own allowlist and isolated backend.

A hosted shared service requires authenticated engineering HTTP and WebSockets plus a stable customer origin. The unchanged dashboard cannot supply custom browser WebSocket headers. A separate authenticated reverse proxy or same-site access boundary would require isolated deployment and verification. Use the loopback setup in UNIFIED_ARCHITECTURE.md.

The Vercel CLI reported the active customer deployment Ready. Its linked Git project currently reports production branch main, unset rootDirectory, build override npx expo export -p web and output dist. The Ready deployment was uploaded from frontend-mobile manually. An approved Git release should set the reviewed branch, frontend-mobile root and use the repository build including prepare-web.cjs.

Render management tools are unavailable in this session. Service logs and current private account settings could not be verified. No deployment or environment settings were changed.

All three Vercel home URLs returned HTTP 200. The engineering Render health probe returned HTTP 200 in 28.64 seconds and the customer Render health probe returned HTTP 200 in 23.09 seconds. These are observed wall times from one probe each and do not identify cold-start state.
