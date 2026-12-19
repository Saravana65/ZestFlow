# Live-Pulse and recent quality signals

![Synthetic ratings](charts/07-ratings.png)

**Every review is synthetic.** No customer feedback was collected. The benchmark calls the existing score function twice against the same records with a six-hour half-life. The 168-hour comparison window includes all fixture records. The 48-hour result uses the normal rolling cutoff. This varies the reporting window only in the isolated comparison. Both use the same exponential weights.

| Fixture | All arithmetic | Recent arithmetic | 168 h decay | 48 h Live-Pulse |
|---|---:|---:|---:|---:|
| Decline |4.20|3.00|1.33|1.33|
| Recovery |1.80|3.00|4.67|4.67|
| Stable |4.00|4.00|4.00|4.00|
| Window boundary |4.33|1.00|4.19|1.00|

For the first three rows, 16 older reviews are followed by four reviews aged 0 to 1.5 hours. Decline moves from five stars to one, recovery reverses that and stable remains at four. The rolling score differs from the arithmetic average by 2.87 stars in each changed case. Both weighted versions agree to two decimals because very old feedback already carries little weight.

The boundary case has twenty five-star reviews at age 49 hours and four one-star reviews at 47 hours. Live-Pulse excludes all twenty older records. A sharp response can arise from the cutoff itself. These fixtures establish sensitivity, not predictive accuracy or review authenticity. All four displayed cases received medium confidence.

[Fixture ages, ratings, sample sizes and scores](pulse.json) include additional runs with zero, one, two and eight new reviews.
