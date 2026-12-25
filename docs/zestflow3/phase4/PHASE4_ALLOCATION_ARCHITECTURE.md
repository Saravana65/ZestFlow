# ZestFlow 3.0 — Phase 4 Allocation Architecture & Audit

## Existing Baseline Audited & Preserved

- `backend/core/rider_assignment.py` (`RiderAssignmentEngine`): performs single-order myopic nearest-idle-rider selection via `haversine_km`, plus overflow rider creation. Preserved unchanged for existing simulation compatibility.

## Phase 4 Global Allocation Engine (`backend/core/allocation.py`)

- **Domain Models:** `AllocationRider`, `AllocationOrder`, `AllocationCostProfile` (`balanced`, `fastest_pickup`, `fairness_weighted`, `deadline_priority`), `AllocationStrategy` (`FIRST_AVAILABLE`, `NEAREST_AVAILABLE`, `GREEDY_MIN_COST`, `HUNGARIAN`), `PairCostBreakdown`, `FairnessMetrics`.
- **Bipartite Hard/Soft Separation:** Hard constraints (availability, capacity, locked status `PICKED_UP`/`DELIVERED`/`CANCELLED`, road-graph reachability) produce `INFEASIBLE_COST` (`1e12`) and are never forced into an assignment.
- **Educational Hungarian Algorithm (`hungarian_solve`):** $O(n^3)$ potential-based Kuhn-Munkres / Jonker-Volgenant solver supporting square & rectangular ($R \times C$) matrices, independently verified against an exact brute-force solver across random & rectangular matrices.
- **Workload Fairness:** Computes Jain's fairness index, Gini coefficient, and workload variance.
- **PostgreSQL Concurrency (`0003_phase4_allocation` + `database/allocation_repository.py`):** Partial unique indexes `uq_active_assignment_order` and `uq_active_assignment_rider` atomically prevent concurrent duplicate assignments.
- **APIs & WebSockets (`main.py` + `models/allocation.py`):** Additive `POST /allocation/preview`, `POST /allocation/execute` (broadcasts `allocation_completed` only after DB commit), `POST /allocation/compare`, and `GET /allocation/history`.
