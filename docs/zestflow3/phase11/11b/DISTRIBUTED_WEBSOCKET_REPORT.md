# Distributed WebSocket Report

Verified in `phase11b_summary.json` (`multi_instance_verification.ws_sustained_cross_replica`), with clients split 50/50 between `backend-a` (`:8001`) and `backend-b` (`:8002`) while simulation events were triggered on `backend-a`:

| Target Clients | Connected | Cross-Replica Events Received | Errors | Elapsed (ms) |
|---:|---:|---:|---:|---:|
| `10` | 10 (100%) | 10 / 10 | 0 | 59.82 |
| `25` | 25 (100%) | 25 / 25 | 0 | 83.21 |
| `50` | 50 (100%) | 50 / 50 | 0 | 191.58 |
| `100` | 100 (100%) | 77 / 100 (within 3s recv window) | 0 | 403.73 |

- Cross-replica Pub/Sub fan-out delivered `100%` of events up to `50` clients and `77/100` within the 3s burst timeout at `100` clients on 2 vCPUs with `0` connection errors.
