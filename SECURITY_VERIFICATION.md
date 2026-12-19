# Security verification

The local engineering listener binds loopback, checks the host and rejects foreign browser origins. The customer listener blocks engineering routes. Local order sessions are HttpOnly and operate over loopback HTTP. Hosted cookies are Secure, SameSite Strict and use the scoped Vercel proxy. Hosted socket grants are single-use, expire after 30 seconds and are scoped to order and origin. Quote and receipt ownership checks remain enforced.

Loopback engineering still trusts local processes. Do not expose it via forwarding, tunneling or a public reverse proxy. Free hosted SQLite storage can disappear on restart, and the engine and grants are held in memory.
