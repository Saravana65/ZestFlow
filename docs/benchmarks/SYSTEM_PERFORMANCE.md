# Host and integrated web measurements

## Loopback API

Thirty sequential GETs per path after one warm-up, using a reused local HTTP connection to the isolated customer listener. No failed requests in 90 timed reads. Nearest-rank p95.

| Endpoint | Median ms | p95 ms |
|---|---:|---:|
| /health |3.96|9.92|
| /restaurants |26.39|64.93|
| /v1/customer/orders, new session |12.88|20.10|

The engineering socket delivered 31 messages over 30 intervals averaging 0.992 seconds, approximately 1.01 messages/s. This includes initial connection behavior. The scoped customer socket emits on change. Its 215 captured messages span three overlapping orders, not a fixed update frequency. [API samples](api.json)

The separate [HTTPS staging probe](staging.json) verified the application CA, health and restaurant reads, a 403 on global orders and a 401 on unauthenticated customer history. Its single cold health request took 2,076 ms including connection setup. It is excluded from the HTTP sample.

## Concurrent simulation

Three runs per row. Median wall time includes gathering all requests and tracing Python allocations. Peak bytes measure incremental traced allocations during admission. Tick columns use 60 samples per workload across the three runs. Rejections are capacity conflicts. The engine serializes state changes under a lock.

| Submitted | Accepted | Rejected | Batch ms | Peak bytes | Tick median ms | Tick p95 ms |
|---:|---:|---:|---:|---:|---:|---:|
|1|1|0|17.87|20773|0.143|1.02|
|3|3|0|91.16|65463|0.451|6.25|
|4|4|0|95.62|66565|0.575|7.70|
|10|10|0|430.25|155117|1.602|8.27|
|25|12|13|431.02|257164|1.983|12.18|
|50|12|38|727.28|462133|2.643|8.85|
|100|12|88|966.83|828521|1.576|10.98|

At one restaurant the rejection rates were 52%, 76% and 88% at the three heaviest loads. Ticks at those loads advance 12 accepted orders. These are in-process measurements with no HTTP request overhead. They cannot support a claim of 100 simultaneous deliveries. [Raw trials](performance.json)

## Browser and catalogue

Headless Edge on Windows used a 440 × 980 viewport. Changing an empty-result restaurant filter to Mehfil and waiting for the first View menu action took a median 25.68 ms across 18 interactions, maximum 37.44 ms. The measurement includes Playwright interaction and browser rendering. Direct repeated catalogue lookup of REST_MEHFIL took a median 0.466 ms per 1,000 calls, approximately 0.466 microseconds per hot lookup. [Host samples](host.json)

[Browser log](web.json) records 173 customer API responses, all HTTP 200. Two sessions placed separate multi-item orders. The dashboard showed ORD_8c9d083a6b78b39071854a8f and ORD_9ea9cdf9be53c68fc760e083. Both streams reported pooling and simulated coordinates. The first reached delivered, the second was in transit at capture end. The third session placed a scheduled order and reached SCHEDULED_HOLD. The dashboard displayed both disruption impact panels and accepted both controls. The traffic message explicitly reported no alternate path.

Regression evidence on the same source revision includes 57 targeted backend passes with three warnings, 17 dashboard passes and 29 mobile passes. No physical-device results are inferred.
