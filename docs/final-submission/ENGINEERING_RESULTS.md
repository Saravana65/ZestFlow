# Engineering results

The archived Phase 19A runs are the source of the numbers below. The evidence validator passed again in Phase 19. Its checks cover recorded data integrity and selected assertions. It does not measure a fresh run. The historical baseline is `3d18363`. The final release adds a pool eligibility gate relative to that baseline. Its default permits the historical benchmark orders, which is why the measurements below remain labeled with their original scenarios. The release itself was separately browser-tested in Phase 18G.

## Search and load switching

Median elapsed wall-clock time across nine paired repetitions of a 100-query batch. Endpoints were deliberately reachable.

| Search | Batch median | Nodes explored | Total path cost | Found |
|---|---:|---:|---:|---:|
| Dijkstra | 75.160 ms | 6,545 | 832.897 min | 100/100 |
| A* | 183.333 ms | 5,890 | 832.897 min | 100/100 |
| GBFS | 78.031 ms | 1,255 | 948.592 min | 100/100 |

A* matched Dijkstra on all paired queries within 0.0001 minute and expanded about 10.0% fewer nodes. GBFS expanded 80.8% fewer nodes than Dijkstra and ran 57.4% faster than A* in this batch. Its total route cost was 13.9% higher than Dijkstra and its median was 3.8% slower than Dijkstra. The surge trace switched A* → GBFS → A* as demand rose and fell. Dijkstra is the reference and is outside the switching rule. [Trials and routes](../benchmarks/ALGORITHM_BENCHMARKS.md)

## Pooling and rider productivity

| Scenario | Riders | Modeled INR per student | Mean delivery | Freshness flags |
|---|---|---|---|---|
| Two biryanis | 2 → 1 | 39.05 → 22.40 | 12 → 12.75 min | 0 → 0 |
| Three biryanis | 3 → 1 | 39.05 → 16.85 | 12 → 13.5 min | 0 → 0 |
| Biryani and ice cream | 2 → 1 | 38.05 → 22.40 | 10 → 12.75 min | 0 → 1 |
| Two ice creams | 2 → 1 | 37.05 → 21.40 | 8 → 8.75 min | 0 → 0 |

Three-biryani modeled cost fell 56.85%, distance fell 3.020 to 1.007 km, and trip productivity rose from one to three students per dispatched rider. Busy share stayed 100% in both arms for that fixture, so this does not establish improved rider time utilization. [Pool traces and definitions](../benchmarks/CAMPUS_POOLING_IMPACT.md)

## Timely Ordering, ETA and Live-Pulse

- Reverse KOT for a 13:00 target calculated 12:45:29 and fired at the 12:45:30 tick. Normal delivery reached 12:57:15, 2.75 minutes early. The +8-minute kitchen case reached 13:05:15, 5.25 minutes late. The two-case mean absolute target error was 4 minutes. [Scheduling traces](../benchmarks/TIMELY_ORDERING_ANALYSIS.md)
- At minute one, 4× segment traffic raised remaining ETA by 3.92 minutes. An eight-minute kitchen delay raised it by 8 minutes. Nine additional orders raised ETA by 3 minutes while the first order actually finished at minute 13. [ETA traces](../benchmarks/DYNAMIC_ETA_ANALYSIS.md)
- Synthetic decline shifted from a lifetime arithmetic 4.20 to a recent weighted 1.33. Recovery shifted from 1.80 to 4.67. A cutoff fixture excluded twenty reviews aged 49 hours and retained four aged 47 hours, yielding 1.00. [Review fixtures](../benchmarks/LIVE_PULSE_ANALYSIS.md)

The archived browser trace also shows two shared orders with positions and accepted local chaos actions. It proves that older controlled run, while the current release verified shared order and WebSocket synchronization separately. [Archived browser trace](../benchmarks/web.json) · [Release verification](../../RELEASE_18G_RESULTS.md)
