# Evidence index

The raw measurements live in [docs/benchmarks](../../benchmarks/) to preserve the historical record and avoid duplicating results. Phase 19 re-ran the recorded-data verifier, not the experiments. No numbers in the submission should be used as commercial or field measurements.

| Topic | Primary files |
|---|---|
| Timing, nodes and path cost | [routing.json](../../benchmarks/routing.json), [algorithm.csv](../../benchmarks/algorithm.csv), paths_N_algorithm.json in the same directory |
| Pooling and cost | [pooling.csv](../../benchmarks/pooling.csv), [pair](../../benchmarks/pool_Pair.json), [triple](../../benchmarks/pool_Triple.json), [mixed](../../benchmarks/pool_Mixed.json), [frozen](../../benchmarks/pool_Frozen.json) |
| Reverse KOT | [normal](../../benchmarks/schedule_Normal.json), [kitchen delay](../../benchmarks/schedule_Kitchen.json) |
| ETA and switching | [normal](../../benchmarks/eta_Normal.json), [traffic](../../benchmarks/eta_Traffic.json), [kitchen](../../benchmarks/eta_Kitchen.json), [waiting](../../benchmarks/eta_Waiting.json), [surge](../../benchmarks/eta_Surge.json) |
| Review weighting | [pulse.json](../../benchmarks/pulse.json) |
| Historical browser exercise | [web.json](../../benchmarks/web.json) and [staging.json](../../benchmarks/staging.json) |
| Current release browser exercise | [Phase 18G results](../../../RELEASE_18G_RESULTS.md) and [screenshots](../../release-evidence/) |

[Methodology](../../benchmarks/BENCHMARK_METHODOLOGY.md) · [Limitations](../../benchmarks/BENCHMARK_LIMITATIONS.md) · [Seven benchmark charts](../../benchmarks/charts/)
