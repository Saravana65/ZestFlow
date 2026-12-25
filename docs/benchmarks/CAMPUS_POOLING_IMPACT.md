# Campus Food Pooling

Each row compares simultaneous independent trips with automatic dispatch on the same pickup, gate and dishes. Values run from independent to automatic. One student corresponds to one order.

| Batch | Riders | Total km | INR per student | Reduction | Mean minutes | Flagged orders |
|---|---|---|---|---:|---|---|
|Two biryanis|2 to 1|2.014 to 1.007|39.05 to 22.40|42.64%|12 to 12.75|0 to 0|
|Three biryanis|3 to 1|3.020 to 1.007|39.05 to 16.85|56.85%|12 to 13.5|0 to 0|
|Biryani and ice cream|2 to 1|2.014 to 1.007|38.05 to 22.40|41.13%|10 to 12.75|0 to 1|
|Two ice creams|2 to 1|2.014 to 1.007|37.05 to 21.40|42.24%|8 to 8.75|0 to 0|

![Distance](charts/04-distance.png)

For three hot meals, riders and route distance fell 66.67%. Average delivery increased 12.5%. Gate handover consumed 1.5 minutes per student in both arms. The pooled rider spent 4.5 minutes serving three people sequentially while independent riders could hand over in parallel. Completions were 12, 13.5 and 15 minutes. In two-order batches the equivalent service sum was three minutes.

![Productivity](charts/03-utilization.png)

Trip productivity rose from one to two or three students per dispatched rider. Assigned rider-minutes divided by dispatched riders times batch makespan remained 100% except for the independent mixed pair at 83.33%. This measure includes kitchen waits and excludes idle reserve riders. It cannot estimate shift utilization.

## Freshness exception

The mixed batch pooled despite a timing mismatch. Ice cream was ready at minute 4, picked up at 8 and delivered at 13.5. Its age was 9.5 minutes, 1.5 beyond its limit. Independent ice cream arrived at minute 8. Both ice creams in the frozen-only pair met their budgets. The mixed result repeated three times. Treat its lower modeled cost as an unacceptable trade-off.

Distance sums assigned route segments once per completed rider trip. No approach distance or return leg is inferred. The existing cost model charges INR 25 per rider, 8 per km, 0.5 per rider-minute and 5 per extra pooled order. We pass elapsed time to the last handover per rider, including waiting. Divide trip costs by students. These are modeled operating estimates. Checkout does not charge those fees.

[Editable totals](pooling.csv) | [Pair](pool_Pair.json) | [Triple](pool_Triple.json) | [Mixed](pool_Mixed.json) | [Frozen](pool_Frozen.json)
