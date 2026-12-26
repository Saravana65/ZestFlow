"""Phase 4 Intelligent Rider Allocation & Global Assignment Optimization.

Implements:
- Rider & Order allocation domain models (Tasks 4 & 5)
- Multi-factor normalized cost matrix with hard/soft constraint separation (Task 6)
- Educational O(n^3) Hungarian Algorithm (Kuhn-Munkres / Jonker-Volgenant potential form) (Task 7)
- Comparable baseline strategies: FIRST_AVAILABLE, NEAREST_AVAILABLE, GREEDY_MIN_COST, HUNGARIAN (Task 8)
- Dynamic reassignment guardrails (Task 9)
- Workload fairness metrics: Jain's index, Gini coefficient, variance (Task 10)

Preserves existing RiderAssignmentEngine and Phase 5 multi-order batching boundaries.
"""
from __future__ import annotations

import math
import statistics
import time
from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum
from typing import Optional, Sequence

from core.advanced_routing import bidirectional_astar
from core.geography import haversine_km, validate_lat_lon
from core.road_network import RoadNetworkGraph

INFEASIBLE_COST = 1e12


class AllocationStrategy(str, Enum):
    FIRST_AVAILABLE = "FIRST_AVAILABLE"
    NEAREST_AVAILABLE = "NEAREST_AVAILABLE"
    GREEDY_MIN_COST = "GREEDY_MIN_COST"
    HUNGARIAN = "HUNGARIAN"


class AllocationProfileName(str, Enum):
    BALANCED = "balanced"
    FASTEST_PICKUP = "fastest_pickup"
    FAIRNESS_WEIGHTED = "fairness_weighted"
    DEADLINE_PRIORITY = "deadline_priority"


@dataclass(frozen=True)
class AllocationCostProfile:
    name: AllocationProfileName = AllocationProfileName.BALANCED
    w_pickup_time: float = 0.45
    w_prep_wait: float = 0.15
    w_deadline_risk: float = 0.25
    w_workload_fairness: float = 0.15
    priority_discount: float = 0.10
    reassignment_penalty: float = 0.35
    dummy_unassigned_penalty: float = 1000.0


COST_PROFILES: dict[AllocationProfileName, AllocationCostProfile] = {
    AllocationProfileName.BALANCED: AllocationCostProfile(),
    AllocationProfileName.FASTEST_PICKUP: AllocationCostProfile(
        name=AllocationProfileName.FASTEST_PICKUP,
        w_pickup_time=0.70,
        w_prep_wait=0.15,
        w_deadline_risk=0.10,
        w_workload_fairness=0.05,
    ),
    AllocationProfileName.FAIRNESS_WEIGHTED: AllocationCostProfile(
        name=AllocationProfileName.FAIRNESS_WEIGHTED,
        w_pickup_time=0.30,
        w_prep_wait=0.10,
        w_deadline_risk=0.20,
        w_workload_fairness=0.40,
    ),
    AllocationProfileName.DEADLINE_PRIORITY: AllocationCostProfile(
        name=AllocationProfileName.DEADLINE_PRIORITY,
        w_pickup_time=0.30,
        w_prep_wait=0.10,
        w_deadline_risk=0.50,
        w_workload_fairness=0.10,
    ),
}


@dataclass
class AllocationRider:
    rider_id: str
    lat: float
    lon: float
    available: bool = True
    current_workload: int = 0
    active_deliveries: int = 0
    vehicle_category: str = "e_bike"
    max_capacity: int = 1
    speed_kmh: float = 24.0
    assigned_travel_mins: float = 0.0
    idle_duration_mins: float = 0.0
    is_simulated: bool = True

    def __post_init__(self) -> None:
        validate_lat_lon(self.lat, self.lon)
        if self.max_capacity < 0 or self.current_workload < 0:
            raise ValueError("Capacity and workload must be non-negative")


@dataclass
class AllocationOrder:
    order_id: str
    restaurant_lat: float
    restaurant_lon: float
    customer_lat: float
    customer_lon: float
    prep_remaining_mins: float = 5.0
    deadline_mins: float = 30.0
    priority: int = 1  # 1=normal, 2=high, 3=urgent
    waiting_duration_mins: float = 0.0
    required_capacity: int = 1
    assignment_status: str = "PENDING"  # PENDING | ASSIGNED | PICKED_UP | DELIVERED | CANCELLED
    current_rider_id: Optional[str] = None
    is_simulated: bool = True

    def __post_init__(self) -> None:
        validate_lat_lon(self.restaurant_lat, self.restaurant_lon)
        validate_lat_lon(self.customer_lat, self.customer_lon)
        if self.required_capacity < 1:
            raise ValueError("required_capacity must be >= 1")


@dataclass
class PairCostBreakdown:
    feasible: bool
    total_cost: float
    pickup_travel_mins: float
    prep_wait_mins: float
    deadline_risk_norm: float
    workload_norm: float
    reassignment_penalty: float
    infeasibility_reason: Optional[str] = None


@dataclass
class RiderAssignmentPair:
    rider_id: str
    order_id: str
    total_cost: float
    pickup_travel_mins: float
    breakdown: PairCostBreakdown


@dataclass
class FairnessMetrics:
    mean_workload: float
    workload_variance: float
    jains_fairness_index: float
    gini_coefficient: float
    max_workload: int
    min_workload: int


@dataclass
class AllocationBatchResult:
    strategy: str
    profile: str
    assignments: list[RiderAssignmentPair]
    unassigned_order_ids: list[str]
    idle_rider_ids: list[str]
    total_cost: float
    mean_cost: float
    max_cost: float
    total_pickup_travel_mins: float
    fairness: FairnessMetrics
    matrix_build_ms: float
    solver_ms: float
    total_ms: float


def compute_fairness_metrics(workloads: Sequence[int]) -> FairnessMetrics:
    """Compute Jain's fairness index, Gini coefficient, and workload variance."""
    if not workloads:
        return FairnessMetrics(0.0, 0.0, 1.0, 0.0, 0, 0)
    n = len(workloads)
    vals = [float(w) for w in workloads]
    mean_w = sum(vals) / n
    var_w = statistics.pvariance(vals) if n > 1 else 0.0
    sum_sq = sum(v * v for v in vals)
    sum_v = sum(vals)
    jains = 1.0 if sum_sq == 0.0 else (sum_v * sum_v) / (n * sum_sq)
    if sum_v == 0.0:
        gini = 0.0
    else:
        abs_diff = sum(abs(vals[i] - vals[j]) for i in range(n) for j in range(n))
        gini = abs_diff / (2.0 * n * sum_v)
    return FairnessMetrics(
        mean_workload=round(mean_w, 4),
        workload_variance=round(var_w, 4),
        jains_fairness_index=round(jains, 4),
        gini_coefficient=round(gini, 4),
        max_workload=int(max(workloads)),
        min_workload=int(min(workloads)),
    )


def evaluate_pair_cost(
    rider: AllocationRider,
    order: AllocationOrder,
    profile: AllocationCostProfile,
    *,
    road_graph: Optional[RoadNetworkGraph] = None,
) -> PairCostBreakdown:
    """Evaluate hard feasibility and normalized soft cost for (rider, order)."""
    if not rider.available:
        return PairCostBreakdown(False, INFEASIBLE_COST, 0.0, 0.0, 0.0, 0.0, 0.0, "rider_unavailable")
    if rider.max_capacity < order.required_capacity:
        return PairCostBreakdown(False, INFEASIBLE_COST, 0.0, 0.0, 0.0, 0.0, 0.0, "insufficient_capacity")
    if order.assignment_status in ("PICKED_UP", "DELIVERED", "CANCELLED"):
        return PairCostBreakdown(False, INFEASIBLE_COST, 0.0, 0.0, 0.0, 0.0, 0.0, "order_locked")

    if road_graph is not None and len(road_graph.nodes) >= 2:
        r_node, _ = road_graph.snap_coordinate(rider.lat, rider.lon)
        rest_node, _ = road_graph.snap_coordinate(order.restaurant_lat, order.restaurant_lon)
        res = bidirectional_astar(road_graph, r_node.node_id, rest_node.node_id)
        if not res.path_found:
            return PairCostBreakdown(False, INFEASIBLE_COST, 0.0, 0.0, 0.0, 0.0, 0.0, "unreachable_on_road_graph")
        pickup_mins = max(0.5, res.total_duration_mins)
    else:
        dist_km = haversine_km(rider.lat, rider.lon, order.restaurant_lat, order.restaurant_lon)
        pickup_mins = (dist_km / max(5.0, rider.speed_kmh)) * 60.0

    # Soft normalized factors (scale ~ [0, 2+])
    pickup_norm = pickup_mins / 15.0
    prep_wait_mins = max(0.0, order.prep_remaining_mins - pickup_mins)
    prep_wait_norm = prep_wait_mins / 10.0

    est_delivery_from_now = max(pickup_mins, order.prep_remaining_mins) + 8.0
    slack = order.deadline_mins - est_delivery_from_now
    deadline_risk_norm = max(0.0, (10.0 - slack) / 10.0)

    workload_norm = rider.current_workload / 5.0
    priority_disc = profile.priority_discount * max(0, order.priority - 1)
    reassignment_pen = (
        profile.reassignment_penalty
        if (order.current_rider_id is not None and order.current_rider_id != rider.rider_id)
        else 0.0
    )

    total = (
        profile.w_pickup_time * pickup_norm
        + profile.w_prep_wait * prep_wait_norm
        + profile.w_deadline_risk * deadline_risk_norm
        + profile.w_workload_fairness * workload_norm
        + reassignment_pen
        - priority_disc
    )
    total = max(0.001, total)

    return PairCostBreakdown(
        feasible=True,
        total_cost=round(total, 6),
        pickup_travel_mins=round(pickup_mins, 4),
        prep_wait_mins=round(prep_wait_mins, 4),
        deadline_risk_norm=round(deadline_risk_norm, 4),
        workload_norm=round(workload_norm, 4),
        reassignment_penalty=round(reassignment_pen, 4),
    )


def hungarian_solve(cost_matrix: Sequence[Sequence[float]]) -> list[tuple[int, int]]:
    """Educational O(n^3) Hungarian Algorithm (Kuhn-Munkres / Jonker-Volgenant potential form).

    Handles arbitrary rectangular R x C non-negative cost matrices by padding to
    N = max(R, C) with dummy high-cost entries, returning matched (row_idx, col_idx)
    pairs within the original R x C bounds.
    """
    rows = len(cost_matrix)
    if rows == 0:
        return []
    cols = len(cost_matrix[0])
    if cols == 0:
        return []

    for r in cost_matrix:
        if len(r) != cols:
            raise ValueError("Ragged cost matrix")
        for val in r:
            if not math.isfinite(val) or val < 0.0:
                raise ValueError(f"Hungarian cost matrix requires finite non-negative values, got {val!r}")

    n = max(rows, cols)
    pad_val = INFEASIBLE_COST
    mat = [[pad_val] * n for _ in range(n)]
    for i in range(rows):
        for j in range(cols):
            mat[i][j] = float(cost_matrix[i][j])

    # 1-indexed arrays for classic O(n^3) potential-based shortest augmenting path
    u = [0.0] * (n + 1)
    v = [0.0] * (n + 1)
    p = [0] * (n + 1)
    way = [0] * (n + 1)

    for i in range(1, n + 1):
        p[0] = i
        j0 = 0
        minv = [float("inf")] * (n + 1)
        used = [False] * (n + 1)
        while True:
            used[j0] = True
            i0 = p[j0]
            delta = float("inf")
            j1 = 0
            row_i0 = mat[i0 - 1]
            u_i0 = u[i0]
            for j in range(1, n + 1):
                if not used[j]:
                    cur = row_i0[j - 1] - u_i0 - v[j]
                    if cur < minv[j]:
                        minv[j] = cur
                        way[j] = j0
                    if minv[j] < delta:
                        delta = minv[j]
                        j1 = j
            for j in range(n + 1):
                if used[j]:
                    u[p[j]] += delta
                    v[j] -= delta
                else:
                    minv[j] -= delta
            j0 = j1
            if p[j0] == 0:
                break
        while True:
            j1 = way[j0]
            p[j0] = p[j1]
            j0 = j1
            if j0 == 0:
                break

    assignment: list[tuple[int, int]] = []
    row_for_col = {j - 1: p[j] - 1 for j in range(1, n + 1)}
    for j in range(cols):
        r_idx = row_for_col.get(j, -1)
        if 0 <= r_idx < rows:
            assignment.append((r_idx, j))
    assignment.sort(key=lambda pair: pair[0])
    return assignment


def scipy_hungarian_solve(cost_matrix: Sequence[Sequence[float]]) -> list[tuple[int, int]]:
    """Accelerated O(n^3) C/Cython Jonker-Volgenant solver via scipy.optimize.linear_sum_assignment."""
    rows = len(cost_matrix)
    if rows == 0:
        return []
    cols = len(cost_matrix[0])
    if cols == 0:
        return []
    for r in cost_matrix:
        if len(r) != cols:
            raise ValueError("Ragged cost matrix")
        for val in r:
            if not math.isfinite(val) or val < 0.0:
                raise ValueError(f"Hungarian cost matrix requires finite non-negative values, got {val!r}")

    from scipy.optimize import linear_sum_assignment
    import numpy as np

    mat = np.asarray(cost_matrix, dtype=float)
    row_ind, col_ind = linear_sum_assignment(mat)
    pairs = [(int(r), int(c)) for r, c in zip(row_ind, col_ind)]
    pairs.sort(key=lambda pair: pair[0])
    return pairs


def solve_assignment(
    cost_matrix: Sequence[Sequence[float]],
    *,
    solver_backend: str = "auto",
    auto_threshold: int = 20,
) -> tuple[list[tuple[int, int]], str]:
    """Workload-aware assignment solver selecting educational Kuhn-Munkres or SciPy."""
    rows = len(cost_matrix)
    cols = len(cost_matrix[0]) if rows > 0 else 0
    mode = (solver_backend or "auto").lower()
    if mode not in {"auto", "educational", "scipy"}:
        raise ValueError(f"Unsupported solver_backend: {solver_backend!r}")
    use_scipy = mode == "scipy" or (mode == "auto" and max(rows, cols) >= auto_threshold)
    if use_scipy:
        try:
            return scipy_hungarian_solve(cost_matrix), "scipy"
        except ImportError:
            pass
    return hungarian_solve(cost_matrix), "educational"


def allocate_riders(
    riders: Sequence[AllocationRider],
    orders: Sequence[AllocationOrder],
    *,
    strategy: AllocationStrategy = AllocationStrategy.HUNGARIAN,
    profile_name: AllocationProfileName = AllocationProfileName.BALANCED,
    road_graph: Optional[RoadNetworkGraph] = None,
    solver_backend: str = "auto",
) -> AllocationBatchResult:
    """Run global or baseline rider-to-order allocation on an immutable snapshot."""
    t_total0 = time.perf_counter()
    profile = COST_PROFILES[profile_name]

    r_count = len(riders)
    o_count = len(orders)

    t_mat0 = time.perf_counter()
    breakdowns: list[list[PairCostBreakdown]] = []
    cost_matrix: list[list[float]] = []
    for r in riders:
        b_row: list[PairCostBreakdown] = []
        c_row: list[float] = []
        for o in orders:
            bd = evaluate_pair_cost(r, o, profile, road_graph=road_graph)
            b_row.append(bd)
            c_row.append(bd.total_cost if bd.feasible else INFEASIBLE_COST)
        breakdowns.append(b_row)
        cost_matrix.append(c_row)
    matrix_build_ms = (time.perf_counter() - t_mat0) * 1000.0

    t_solve0 = time.perf_counter()
    matched_indices: list[tuple[int, int]] = []
    if r_count > 0 and o_count > 0:
        if strategy == AllocationStrategy.HUNGARIAN:
            raw_pairs, _ = solve_assignment(cost_matrix, solver_backend=solver_backend)
            matched_indices = [
                (ri, oi) for ri, oi in raw_pairs if breakdowns[ri][oi].feasible
            ]
        elif strategy == AllocationStrategy.FIRST_AVAILABLE:
            used_r: set[int] = set()
            for oi in range(o_count):
                for ri in range(r_count):
                    if ri not in used_r and breakdowns[ri][oi].feasible:
                        used_r.add(ri)
                        matched_indices.append((ri, oi))
                        break
        elif strategy == AllocationStrategy.NEAREST_AVAILABLE:
            used_r = set()
            for oi in range(o_count):
                best_ri = None
                best_t = float("inf")
                for ri in range(r_count):
                    if ri not in used_r and breakdowns[ri][oi].feasible:
                        pt = breakdowns[ri][oi].pickup_travel_mins
                        if pt < best_t:
                            best_t = pt
                            best_ri = ri
                if best_ri is not None:
                    used_r.add(best_ri)
                    matched_indices.append((best_ri, oi))
        elif strategy == AllocationStrategy.GREEDY_MIN_COST:
            candidates = [
                (cost_matrix[ri][oi], ri, oi)
                for ri in range(r_count)
                for oi in range(o_count)
                if breakdowns[ri][oi].feasible
            ]
            candidates.sort(key=lambda x: (x[0], x[1], x[2]))
            used_r = set()
            used_o: set[int] = set()
            for _, ri, oi in candidates:
                if ri not in used_r and oi not in used_o:
                    used_r.add(ri)
                    used_o.add(oi)
                    matched_indices.append((ri, oi))
    solver_ms = (time.perf_counter() - t_solve0) * 1000.0

    assigned_r = {ri for ri, _ in matched_indices}
    assigned_o = {oi for _, oi in matched_indices}

    assignments: list[RiderAssignmentPair] = []
    for ri, oi in sorted(matched_indices, key=lambda p: p[1]):
        bd = breakdowns[ri][oi]
        assignments.append(
            RiderAssignmentPair(
                rider_id=riders[ri].rider_id,
                order_id=orders[oi].order_id,
                total_cost=bd.total_cost,
                pickup_travel_mins=bd.pickup_travel_mins,
                breakdown=bd,
            )
        )

    unassigned_orders = [orders[oi].order_id for oi in range(o_count) if oi not in assigned_o]
    idle_riders = [riders[ri].rider_id for ri in range(r_count) if ri not in assigned_r]

    costs = [a.total_cost for a in assignments]
    total_cost = round(sum(costs), 6)
    mean_cost = round(total_cost / len(costs), 6) if costs else 0.0
    max_cost = round(max(costs), 6) if costs else 0.0
    total_pickup = round(sum(a.pickup_travel_mins for a in assignments), 4)

    projected_workloads = [
        riders[ri].current_workload + (1 if ri in assigned_r else 0)
        for ri in range(r_count)
    ]
    fairness = compute_fairness_metrics(projected_workloads)
    total_ms = (time.perf_counter() - t_total0) * 1000.0

    return AllocationBatchResult(
        strategy=strategy.value,
        profile=profile_name.value,
        assignments=assignments,
        unassigned_order_ids=unassigned_orders,
        idle_rider_ids=idle_riders,
        total_cost=total_cost,
        mean_cost=mean_cost,
        max_cost=max_cost,
        total_pickup_travel_mins=total_pickup,
        fairness=fairness,
        matrix_build_ms=round(matrix_build_ms, 4),
        solver_ms=round(solver_ms, 4),
        total_ms=round(total_ms, 4),
    )
