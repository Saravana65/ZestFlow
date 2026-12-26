# Rolling Update and Rollback Report

Verified via `helm history zestflow3 -n zestflow3`:
1. **Revision 1 (`Install complete`):** Initial 2-replica deployment (`3.0.0-p11c`).
2. **Revision 2 (`Upgrade complete`):** Healthy rolling update (`appVersion=3.0.0-p11c-r2`).
3. **Revision 3 (`failed: context deadline exceeded`):** Deliberately deployed `backend.image.tag=nonexistent-fail` (`FAILED_ROLLOUT_EXIT=1`); `maxUnavailable: 0` preserved Revision 2 serving pods.
4. **Revision 4 (`Rollback to 2`):** `helm rollback zestflow3 2` succeeded and `/health/ready` returned `{"status":"ready","redis_connected":true}`.
