# ETA under disruption

![ETA response](charts/06-eta.png)

The initial forecast was 13.02 minutes. Values below are minutes remaining immediately around minute one. Completion is measured from placement for the original order.

| Test | Before | After | Change | Completion |
|---|---:|---:|---:|---:|
| [Normal](eta_Normal.json) |12.02|12.02|0|12|
| [Traffic on current segment, 4×](eta_Traffic.json) |12.02|15.94|+3.92|15.75|
| [Kitchen delay, 8 minutes](eta_Kitchen.json) |12.02|20.02|+8|20|
| [Rider waiting](eta_Waiting.json) |12.02|12.02|0|12|
| [Nine additional orders](eta_Surge.json) |12.02|15.02|+3|13|

Waiting occurs naturally at minute one in the normal run. The preceding tick at 0.75 minutes showed 12.27 remaining. Reading twice at the transition adds no time. The rider waited seven minutes. The waiting trace coincides with normal and is omitted from the line chart. Kitchen delay extended waiting to 15 minutes.

No nonfinite, negative or consecutive identical positive ETA readings occurred in the five first-order traces sampled every 15 simulated seconds. Zero at delivery is expected. ETA is responsive but imperfect. For example, the surge predicted completion at minute 16.02 for the first order, which actually finished at minute 13.

Each trace row stores elapsed minutes, order state, remaining minutes, active selector mode and that order's execution label. The dashboard trial used 3× traffic and five minutes of kitchen delay. It demonstrated visible state updates and retained the route. The controlled cases above isolate each event.
