# Authentication Architecture

- **Password Hashing:** Python stdlib `hashlib.scrypt(n=16384, r=8, p=1, dklen=32)` with random 16-byte salt and `hmac.compare_digest` verification (timing-safe dummy check on unknown email to mitigate user enumeration).
- **Tokens:** HS256 JWT access tokens (`15m` default TTL) and refresh tokens (`7d` default TTL) with unique `jti`.
- **Refresh Rotation & Reuse Detection:** `/auth/refresh` revokes the used refresh `jti` and issues a new pair; presenting an already-revoked refresh token revokes all active refresh tokens for that user.
- **Logout:** `/auth/logout` revokes both the access `jti` and supplied refresh `jti`.
- **Dev Accounts:** Seeded only when `ZESTFLOW_ENV` is `development` or `testing`.
