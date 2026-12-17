# Catalogue Performance Benchmarks

Measured via `scripts/benchmarkCatalogue.ts` on Node.js v24.15.0 against the committed **105-restaurant, 1,078-item** demonstration dataset (`Map`-indexed `demoRepository`).

| Operation | Measured Time |
| :--- | :--- |
| Catalogue initialization & index build | `647.562 ms` |
| Restaurant lookup by ID (`Map`, avg of 1,000) | `0.00039 ms` |
| Food item lookup by ID (`Map`, avg of 1,000) | `0.00048 ms` |
| Restaurant pagination (page 2, size 20) | `0.141 ms` |
| Cuisine filtering (`Biryani`) | `0.896 ms` |
| Price filtering (`<= ₹280`) | `0.142 ms` |
| Rating filtering (`>= 4.3`) | `0.181 ms` |
| Restaurant sorting (all 105 by rating) | `0.875 ms` |
| Generating all 20 restaurant collections | `4.526 ms` |
| Generating all 10 student meal collections | `2.228 ms` |

> **Note**: These are Node.js CPU execution benchmarks; physical mid-range Android device scroll profiling remains pending.
