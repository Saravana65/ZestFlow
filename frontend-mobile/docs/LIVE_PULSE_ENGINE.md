# Live-Pulse Engine (`services/livePulseEngine.ts` & `services/reviewAggregationService.ts`)

- **Rolling Window**: 48 hours (`0 <= ageHours <= 48`, exact 48h boundary inclusive).
- **Half-Life**: 6 hours (`λ = ln(2) / 6`).
- **Confidence States**: `NO_RECENT_DATA` (0 reviews), `LIMITED_RECENT_DATA` (1–4 reviews), `SUFFICIENT_RECENT_DATA` (5+ reviews).
- **Empty State**: Returns `null` score when 0 eligible reviews exist (never fabricates a default 4.5 rating).
- **Separation**: Restaurant-level (`RESTAURANT`) and dish-level (`FOOD_ITEM`) denominators are strictly separated; missing aspect ratings are excluded rather than treated as 0.
