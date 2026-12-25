# ZestFlow | What sharing a campus gate changes

**Three students, one restaurant, one gate.** In the matched biryani simulation, the same three meals took one rider instead of three. Modeled distance fell from 3.020 to 1.007 km and modeled delivery cost per student fell from INR 39.05 to 16.85. The queue at the gate mattered. The last student received food three minutes later. Mean delivery rose from 12 to 13.5 minutes. All three stayed inside their freshness budgets.

![Cost comparison](charts/02-cost.png)

## What to show the judges

1. Search for Mehfil, add two dishes and place two separate orders from different sessions. Show the same IDs in Simulation Lab. One multi-item cart is one order. Watch automatic matching and the simulated rider marker.
2. Trigger a kitchen delay and traffic injection. Show the ETA and the dashboard impact messages. In the recorded web run the engine retained the existing route because it had no alternative. The [controlled ETA trial](DYNAMIC_ETA_ANALYSIS.md) uses different delay values.
3. Place a scheduled order. Show the hold state. Use the [timing chart](charts/05-punctuality.png) for the simulation outcome. The normal case arrived 2.75 minutes early. An eight-minute kitchen delay made it 5.25 minutes late.
4. Explain the [freshness failure](CAMPUS_POOLING_IMPACT.md). One pooled ice cream took 9.5 minutes from readiness to handover against an eight-minute limit. Recommend a future dispatch check that includes pickup waiting and sequential handovers. This phase did not change dispatch.
5. Close with [synthetic review evidence](LIVE_PULSE_ANALYSIS.md). Four recent low ratings pulled Live-Pulse to 1.33 while the arithmetic average stayed at 4.20. The exercise tests recency sensitivity only.

## What the evidence supports

The integrated web demo is ready for a rehearsed recording with a running local simulator. All seven [figures](charts) use captured data. This is a small scenario study. Do not extrapolate campus-wide savings or promise freshness, on-time arrival or production throughput. Review [limitations](BENCHMARK_LIMITATIONS.md), [system evidence](SYSTEM_PERFORMANCE.md), [algorithm trade-offs](ALGORITHM_BENCHMARKS.md) and [reproduction steps](BENCHMARK_METHODOLOGY.md) before presenting.
