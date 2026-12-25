# SQLite Backup Transfer Guide (Local Windows → GitHub Codespaces)

The 3 backed-up SQLite databases live in `ZestFlow-3/backend/data/backups/phase2_pre_migration/` (gitignored, **never** commit to Git):

| File | Size (bytes) | SHA-256 |
|---|---:|---|
| `zestflow_cache.db` | 110,592 | `5990853fececb9237f5604621baaea284d8cad35af0d463554d41db8af8a63db` |
| `zestflow_reviews.db` | 53,248 | `7ea343b17f84d63ee0a9edd636d6154758085ef48b43b2779af391f4a5155d38` |
| `zestflow_schedules.db` | 53,248 | `751f5b0e701823b23113baf392129b5ad246e029c3f4aa92dd3b1dc0ff7a39d1` |

## Secure Transfer Procedure

1. Open your GitHub Codespace on branch `engineering/zestflow-3`.
2. In the Codespaces VS Code Explorer, create `backend/data/backups/phase2_pre_migration/`.
3. Drag-and-drop (or right-click → **Upload...**) the 3 `.db` files directly over the encrypted Codespaces HTTPS session.
4. Verify integrity inside the Codespaces terminal:

```bash
sha256sum backend/data/backups/phase2_pre_migration/*.db
```

Confirm all three SHA-256 hashes match the table above before running `migrate_sqlite_to_postgres.py`.
