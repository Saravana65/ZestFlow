# Search cost and route quality

![Paired route comparison](charts/01-routing.png)

Median elapsed milliseconds for a batch of independent path queries, nine repetitions. The mode column shows what the dispatch selector would choose for that many active orders. All three searches were timed directly for each batch regardless of dispatch choice.

| Queries | Dijkstra | A* | GBFS | Selected |
|---:|---:|---:|---:|---|
|1|0.939|2.311|0.655|A*|
|3|1.036|3.298|1.391|A*|
|4|2.427|6.931|1.955|GBFS|
|10|6.818|16.320|5.074|GBFS|
|25|16.658|36.108|17.703|GBFS|
|50|44.143|80.257|33.692|GBFS|
|100|75.160|183.333|78.031|GBFS|

## The 100-query batch

| Search | Nodes explored | Total km | Total cost in minutes | Mean travel minutes | Found | Travel over 8 min |
|---|---:|---:|---:|---:|---:|---:|
|Dijkstra|6,545|325.585|832.897|8.329|100/100|58|
|A*|5,890|325.585|832.897|8.329|100/100|58|
|GBFS|1,255|358.960|948.592|9.486|100/100|73|

A* matched Dijkstra's cost on every query within 0.0001 minute and explored 10.01% fewer nodes. Its higher host time shows that fewer expansions alone do not imply lower elapsed time. GBFS explored 80.83% fewer nodes than Dijkstra and ran 57.44% faster than A* by median batch time. Compared with Dijkstra it took 3.82% longer on this host and returned 10.25% more distance and 13.89% more travel cost. Do not claim a consistent speed win.

The 8-minute screen uses the ice cream budget as a travel-only diagnostic. No route exceeded 30 minutes. Searches receive no preparation or handover timestamps. Actual freshness violations are measured [in dispatch](CAMPUS_POOLING_IMPACT.md). Directed, deliberately reachable endpoints explain 100% success. No disconnected paths were sampled.

The surge trace switched active mode from A* to GBFS when nine orders joined the first, then back to A* as demand fell. The first order retained its A* execution label. Dijkstra is the reference search and is not selected by this threshold. Query batches do not imply 100 simultaneous orders were admitted.

[All metrics](algorithm.csv) | [Timed trials](routing.json) | [Switch trace](eta_Surge.json). Files named paths_N_algorithm.json contain per-query measurements in workload order.
