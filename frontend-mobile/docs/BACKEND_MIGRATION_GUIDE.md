# Additive storage

Use CHECKOUT_DB in a separate development data directory. First use creates customer_sessions, quotes and submissions if absent. The unique oid links each stored JSON receipt and item breakdown to an engine order. Legacy cache, review and scheduling databases retain their schemas. Back up SQLite consistently with the process stopped before migration. To roll back stop the local runner, retain the database and return to the original app. Do not delete tables or reset production. Engine state remains process-local.
