# Submission recovery

Mobile persists the payload and UUID before the POST. Timeout, lost responses and restart leave a Recover action. It resubmits the identical request. SQLite reserves the session and key with a unique quote constraint before entering the engine. Conflicting reuse returns 409. Matching retries return the same receipt with refreshed status. Only a confirmed receipt clears the saved cart.

A single-process async lock serializes checkout creation. SQLite and the in-memory engine do not share a transaction. A crash between reservation and receipt may leave a pending row. Investigate such rows against the simulation before manual recovery. Never bypass a pending submission with a fresh key. No automatic cross-process recovery is claimed.
