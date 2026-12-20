# Innovation summary

| Campus friction | ZestFlow design | What the evidence supports |
|---|---|---|
| Many similar deliveries to one gate | Capacity, detour, timing and freshness-aware pools | Lower modeled cost and distance in same-gate fixtures, with time and freshness tradeoffs |
| Meals arrive during class | Timely Ordering and backward kitchen release | A measurable release time and forecast revisions, with one late case under kitchen disruption |
| ETA stays fixed during disruption | Recalculate remaining work by order state | Immediate ETA changes under controlled traffic and kitchen injections |
| Recent quality changes are hidden in averages | Time-decayed scores in a rolling 48-hour window | Sensitivity to recent synthetic ratings and window boundaries |
| Engineering telemetry diverges from what a student sees | Shared engine with separate customer and engineering listeners | Matching browser order ID, scoped customer event and engineering snapshot locally |
| Path search becomes expensive under load | A* below the threshold and GBFS option during surge | Reduced expansions with a route-cost tradeoff in the measured workload |

Use the [technical documentation](TECHNICAL_DOCUMENTATION.md) for inputs, outputs, formulas, workflows and pilot considerations.
