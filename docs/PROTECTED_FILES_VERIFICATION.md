# Protected files verification

Compared the integration checkout to d23ca2bef870dffb04a85067d6b135a2c151abdb. Phase 18A changes are limited to frontend-mobile and docs.

| Tree or artifact | Value |
|---|---|
| Original production HEAD | e0f1aa2c10ae83264d8b3fba224fe1970d5a3dbd |
| Engineering frontend on production and integration | c61a25adb7c92531830fbc775f49159bd9c6dde1 |
| Integration backend before and after | 2bbdaf844aa07dc4602ff4fd7b76e089c3f66e3c |
| Existing 2.1 APK SHA-256 | 023d330501dd4059f4132872d5afe2c6da5f261d36827f102b6a28b874eb0619 |

The pre-existing Phase 17C customer extensions distinguish the integration backend from original production. Phase 18A introduced no changes to either backend, the engineering frontend, shared schemas or algorithms. Offline tests and live simulation used separate source archives of the baseline. No recovery directory or signing material was edited. The mobile source and tests used for local verification were compared with the unified checkout, ignoring line endings.
