# WebSocket Scalability Report

Measured against live `uvicorn` `/ws/simulation` endpoint (`docs/zestflow3/phase10/results/phase10_summary.json`, `api_and_ws.ws_scalability`):

| Target Clients | Connected Clients | Errors | Total Connect Time (ms) |
|---:|---:|---:|---:|
| `10` | 10 (100%) | 0 | 25.53 |
| `25` | 25 (100%) | 0 | 38.42 |
| `50` | 50 (100%) | 0 | 71.65 |
| `100` | 100 (100%) | 0 | 235.61 |

## Findings
- All `100` simultaneous WebSocket clients connected in `235.61 ms` with `0` connection drops or errors.
- Existing `/ws/simulation` contract remains intact for both legacy simulation clients and the Fleet Command Centre.
