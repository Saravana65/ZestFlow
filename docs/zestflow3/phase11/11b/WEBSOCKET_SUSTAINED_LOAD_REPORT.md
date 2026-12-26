# WebSocket Sustained Load Report

- Sustained cross-replica broadcast verification (`phase11b_summary.json`):
  - `10` clients (`5` on A, `5` on B): `10/10` connected, `10/10` received (`59.82 ms`, `0` errors).
  - `25` clients (`12` on A, `13` on B): `25/25` connected, `25/25` received (`83.21 ms`, `0` errors).
  - `50` clients (`25` on A, `25` on B): `50/50` connected, `50/50` received (`191.58 ms`, `0` errors).
  - `100` clients (`50` on A, `50` on B): `100/100` connected, `77/100` received within 3s burst timeout (`403.73 ms`, `0` connection errors).
- Durable replay after disconnection remains served by PostgreSQL `/des/runs/{run_id}/replay`.
