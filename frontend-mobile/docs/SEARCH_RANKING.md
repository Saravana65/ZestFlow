# Search Ranking (`services/searchRanking.ts`)

## Deterministic Weights

| Signal | Weight |
| :--- | :--- |
| Exact name match | `100` |
| Full query prefix match | `75` |
| Multi-word full match | `+55` |
| Partial name match | `40` |
| Cuisine / category / locality match | `28` |
| Synonym match | `22` |
| Description / menu item match | `14` |
| Fuzzy typo match | `10` |
| Available / open bonus | `+6` |
| Selected delivery zone bonus | `+5` |
| Bestseller / favourite bonus | `+4` |
| Rating multiplier | `rating * 1.5` |

Tie-breakers use deterministic entity IDs (`localeCompare`) so ordering is reproducible.
