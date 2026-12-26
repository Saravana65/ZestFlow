# WebSocket Reliability & Scalability Benchmark

Executed against live Kubernetes Ingress (`ws://127.0.0.1:8080/ws/simulation`) via `backend/scripts/phase11d_benchmark.py`.

| Concurrent Clients | Target Events / Client | Expected Total | Received Total | Delivery Ratio | Duplicate Ticks | Ordering Errors | Failures | Median Recv (ms) | Wall Time (s) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 10 | 5 | 50 | 50 | 1.0000 | 0 | 0 | 0 | 244.50 | 1.289 |
| 25 | 5 | 125 | 125 | 1.0000 | 0 | 0 | 0 | 389.14 | 2.020 |
| 50 | 5 | 250 | 250 | 1.0000 | 0 | 0 | 0 | 379.71 | 2.032 |

Additionally, `test_websocket_sustained_multi_event_and_slow_client_isolation` verified 25 healthy clients receiving 10/10 ordered events while evicting a slow (`0.35s` > `0.1s` deadline) client and replaying `since_seq=5` (`[6, 7, 8, 9, 10]`).
