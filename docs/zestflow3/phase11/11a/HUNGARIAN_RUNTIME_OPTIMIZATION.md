# Hungarian Runtime Optimization

## Implementation (`backend/core/allocation.py`)
- Preserved `hungarian_solve(cost_matrix)` as the educational $O(n^3)$ Kuhn-Munkres implementation.
- Added `scipy_hungarian_solve(cost_matrix)` using `scipy.optimize.linear_sum_assignment`.
- Added `solve_assignment(cost_matrix, solver_backend="auto", auto_threshold=20)` selecting SciPy automatically for matrices with `max(rows, cols) >= 20`.
- **Tie-breaking note:** Both solvers yield identical optimal total cost (`cost_diff = 0.0`); equal-cost ties may resolve to different valid pairings due to Jonker-Volgenant vs Kuhn-Munkres traversal order.

## Measured Results (`phase11a_summary.json`)
| Matrix Size | Educational (ms) | SciPy (ms) | Speedup | Cost Diff |
|---|---:|---:|---:|---:|
| `50x50` | 3.398 | 0.329 | 10.3x | 0.0 |
| `100x100` | 16.684 | 1.168 | 14.3x | 0.0 |
| `250x250` | 121.217 | 6.897 | 17.6x | 0.0 |

- **5,000-Order DES (`STRATEGY_C_HUNGARIAN`):** `5,796` orders generated, `2,996` delivered (`0.5313` eligible), `20,600` events in **`13,767.156 ms`** (`1,496.3` events/s, `105` Hungarian calls, `5,418.43 KiB` peak memory) vs `8,819,886.662 ms` in Phase 10 (**640.7x** faster).
