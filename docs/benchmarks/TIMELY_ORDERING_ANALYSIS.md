# Reverse KOT and delivery punctuality

![Signed arrival error](charts/05-punctuality.png)

A student orders biryani at noon for 13:00 IST. Reverse kitchen order ticket scheduling calculates a trigger at 12:45:29 and fires on the 12:45:30 tick. The initial estimated arrival is 12:57:30. Both cases use the same route and request.

| Case | Ready and picked up | Delivered | Error vs target | Rider waiting | Food waiting |
|---|---|---|---:|---:|---:|
| Normal |12:53:15|12:57:15|−2.75 min|7 min|0 min|
| Kitchen +8 min |13:01:15|13:05:15|+5.25 min|15 min|0 min|

The delay was injected at 12:46:30, after preparation started. Remaining ETA moved from 11.77 to 19.77 minutes, implying 13:06:16 arrival to the nearest second. The delayed order landed about 1.02 minutes earlier than that revised forecast. Initial absolute prediction errors were 0.25 and 7.75 minutes. Mean absolute error versus the requested deadline was 4 minutes. One of two distinct cases arrived by the requested time. Replays do not increase the sample of independent cases.

Waiting is accumulated from rider waiting-state ticks. Food waiting is pickup minus readiness. Resolution is 15 simulated seconds. Both cases had zero freshness violations. A single kitchen delay misses the requested time despite the ETA adjustment.

[Normal trace](schedule_Normal.json) | [Delayed trace](schedule_Kitchen.json)
