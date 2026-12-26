# ML Ablation Report

Source: `docs/zestflow3/phase10/results/phase10_summary.json` (`ml.ablation`), comparing `RULE_BASED` (`ML_DISABLED`) vs `XGBOOST` across 4 operational scenarios:

| Scenario | Mode | Eligible Completion | Mean Delivery (m) | Mean Quality | Wall Clock (ms) |
|---|---|---:|---:|---:|---:|
| `rider_shortage` | `RULE_BASED` | 0.6512 | 28.819 | 0.8393 | — |
| `rider_shortage` | `XGBOOST` | 0.6628 | 29.486 | 0.8421 | 1,328.55 |
| `traffic_disruption` | `RULE_BASED` | 0.8372 | 38.839 | — | — |
| `traffic_disruption` | `XGBOOST` | 0.8023 | 37.535 | — | — |
| `kitchen_delays` | `RULE_BASED` | 1.0000 | 29.475 | 0.8444 | — |
| `kitchen_delays` | `XGBOOST` | 1.0000 | 29.475 | 0.8444 | — |
| `quality_sensitive` | `RULE_BASED` | — | 26.186 | 0.8588 | — |
| `quality_sensitive` | `XGBOOST` | — | 28.033 | 0.8000 | — |

## Findings
- Under `rider_shortage`, `XGBOOST` slightly increases eligible completion (`0.6628` vs `0.6512`) and quality (`0.8421` vs `0.8393`).
- Under `traffic_disruption`, `XGBOOST` reduces mean delivery time (`37.535m` vs `38.839m`) with lower completion (`0.8023` vs `0.8372`).
- Under `quality_sensitive`, `RULE_BASED` outperforms `XGBOOST` on both mean delivery (`26.186m` vs `28.033m`) and mean quality (`0.8588` vs `0.8000`), confirming that synthetic-trained XGBoost is not universally superior to deterministic rules under out-of-distribution quality constraints.
