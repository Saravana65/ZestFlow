# Search Performance Benchmarks

Measured via `scripts/benchmarkSearch.ts` on Node.js v24.15.0 against the **105-restaurant, 1,078-dish** catalogue (`1,183` total indexed documents).

| Benchmark | Measured Time | Result Count |
| :--- | :--- | :--- |
| Search index initialization (`indexInit`) | `56.703 ms` | `1,183` docs |
| Exact restaurant lookup (`"Saffron Bowl & Biryani"`) | `51.904 ms` | `59` |
| Exact dish lookup (`"Ghee Roast Masala Dosa"`) | `19.488 ms` | `233` |
| Prefix search (`"Bir"`) | `4.691 ms` | `14` |
| Fuzzy/synonym search (`"Biriyani"`) | `7.523 ms` | `168` |
| Fuzzy search (`"Mommos"`) | `5.047 ms` | `49` |
| Synonym search (`"Dahi"`) | `4.027 ms` | `55` |
| Multi-word search (`"Chicken Dum Biryani"`) | `11.755 ms` | `337` |
| Student budget query (`"Biryani under 250"`) | `2.934 ms` | `104` |
| Autocomplete suggestions (`"bir"`) | `0.712 ms` | `8` |
| Combined restaurant filter + sort | `5.167 ms` | `8` |
| Combined dish filter + sort | `4.541 ms` | `56` |
| Pagination slice (`pageSize = 20`) | `6.389 ms` | `20` |

> **Note**: These are Node.js CPU timings; physical Android device UI/scroll profiling remains pending.
