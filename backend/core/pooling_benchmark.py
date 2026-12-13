from __future__ import annotations

import asyncio
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Optional

from config import IST_TZ
from core.clustering import ClusteringConfig
from core.cost_model import CostModelConfig, compare_pooled_vs_independent
from core.heuristics import classify_simulation_dish_defaults
from core.pool_manager import PoolManager
from core.pooling import PoolingEngine, RiderCandidateState
from core.rider_assignment import RiderAssignmentEngine
from core.route_optimizer import MultiStopRouteOptimizer, StopOrderSpec


@dataclass(frozen=True)
class PoolingBenchmarkRow:
    scenario: str
    order_count: int
    ind_riders_used: int
    pooled_riders_used: int
    ind_distance_km: float
    pooled_distance_km: float
    distance_reduction_pct: float
    ind_duration_mins: float
    pooled_duration_mins: float
    avg_order_eta_mins: float
    max_order_delay_mins: float
    freshness_violations: int
    on_time_pct: float
    pooling_accepted: int
    pooling_rejected: int
    search_exec_time_ms: float
    nodes_explored: int
    ind_cost_inr: float
    pooled_cost_inr: float
    simulated_savings_inr: float


def _make_order(
    idx: int,
    rest_name: str,
    food_item: str,
    loc_name: str,
    rest_coord: list[float],
    drop_coord: list[float],
    now: datetime,
    kpt_override: Optional[float] = None,
    fresh_override: Optional[float] = None,
    target_offset_mins: Optional[float] = None,
) -> StopOrderSpec:
    kpt_est, fresh_est = classify_simulation_dish_defaults(food_item)
    kpt = kpt_override if kpt_override is not None else kpt_est
    fresh = fresh_override if fresh_override is not None else fresh_est
    target_dt = now + timedelta(minutes=target_offset_mins) if target_offset_mins else None
    return StopOrderSpec(
        order_id=f"BM_{idx}",
        restaurant=rest_name,
        location=loc_name,
        restaurant_coords=rest_coord,
        drop_coords=drop_coord,
        food_ready_time=now + timedelta(minutes=kpt),
        freshness_limit_mins=fresh,
        target_time=target_dt,
    )


async def _evaluate_scenario(
    name: str,
    orders: list[StopOrderSpec],
    now: datetime,
    traffic_factor: float = 1.0,
) -> PoolingBenchmarkRow:
    optimizer = MultiStopRouteOptimizer(gbfs_order_threshold=4)
    pooling = PoolingEngine(
        route_optimizer=optimizer,
        clustering_config=ClusteringConfig(
            gate_cluster_radius_km=0.80,
            restaurant_cluster_radius_km=0.80,
        ),
        cost_config=CostModelConfig(),
        max_capacity=3,
    )
    pool_mgr = PoolManager()
    assigner = RiderAssignmentEngine(pooling, pool_mgr)

    anchor = [17.5165, 78.6272]
    # 1. Independent baseline
    ind_distances: list[float] = []
    ind_durations: list[float] = []
    ind_costs: list[float] = []
    for o in orders:
        p_ind, b_ind = await pooling.evaluate_dedicated_plan(
            order=o,
            rider_coords=o.restaurant_coords,
            now=now,
            active_zone_orders=len(orders),
            traffic_factor=traffic_factor,
            reconstruct_geometry=False,
        )
        ind_distances.append(b_ind.total_distance_km)
        ind_durations.append(b_ind.total_duration_mins)
        ind_costs.append(b_ind.simulated_delivery_cost_inr)

    # 2. Pooled assignment
    riders: dict[str, RiderCandidateState] = {}
    rider_plans = {}
    total_exec_ms = 0.0
    total_nodes = 0
    rider_seq = 0

    for o in orders:
        candidates = list(riders.values())
        res = await assigner.assign_order(
            new_order=o,
            all_riders=candidates,
            now=now,
            active_zone_orders=len(orders),
            create_rider_coords=o.restaurant_coords,
            reconstruct_geometry=False,
        )
        total_exec_ms += res.plan.execution_time_ms
        total_nodes += res.plan.nodes_explored

        if res.mode == "POOLED" and res.rider_id is not None:
            r_state = riders[res.rider_id]
            r_state.existing_orders.append(o)
            rider_plans[res.rider_id] = (res.plan, res.plan_cost)
        else:
            rider_seq += 1
            rid = f"BR_{rider_seq}"
            riders[rid] = RiderCandidateState(
                rider_id=rid,
                lat=o.restaurant_coords[0],
                lon=o.restaurant_coords[1],
                is_idle=False,
                carrying_capacity=3,
                existing_orders=[o],
            )
            rider_plans[rid] = (res.plan, res.plan_cost)

    pooled_dist_km = sum(p.total_distance_km for p, _ in rider_plans.values())
    pooled_dur_mins = sum(p.total_duration_mins for p, _ in rider_plans.values())
    pooled_cost_inr = sum(c.simulated_delivery_cost_inr for _, c in rider_plans.values())

    order_etas: list[float] = []
    order_delays: list[float] = []
    violations = 0
    on_time = 0

    for plan, _ in rider_plans.values():
        if plan.freshness_report is None:
            continue
        for ev in plan.freshness_report.per_order.values():
            eta_m = max(0.0, (ev.predicted_delivery_time - now).total_seconds() / 60.0)
            order_etas.append(eta_m)
            order_delays.append(ev.post_ready_wait_mins + ev.lateness_mins)
            if not ev.is_feasible:
                violations += 1
            else:
                on_time += 1

    ind_dist = sum(ind_distances)
    dist_red = round(((ind_dist - pooled_dist_km) / ind_dist) * 100.0, 2) if ind_dist > 1e-6 else 0.0
    ind_cost = round(sum(ind_costs), 2)
    savings = round(ind_cost - pooled_cost_inr, 2)

    return PoolingBenchmarkRow(
        scenario=name,
        order_count=len(orders),
        ind_riders_used=len(orders),
        pooled_riders_used=len(riders),
        ind_distance_km=round(ind_dist, 3),
        pooled_distance_km=round(pooled_dist_km, 3),
        distance_reduction_pct=dist_red,
        ind_duration_mins=round(sum(ind_durations), 2),
        pooled_duration_mins=round(pooled_dur_mins, 2),
        avg_order_eta_mins=round(sum(order_etas) / max(1, len(order_etas)), 2),
        max_order_delay_mins=round(max(order_delays) if order_delays else 0.0, 2),
        freshness_violations=violations,
        on_time_pct=round((on_time / max(1, len(orders))) * 100.0, 1),
        pooling_accepted=pooling.accepted_pools,
        pooling_rejected=pooling.rejected_pool_attempts,
        search_exec_time_ms=round(total_exec_ms, 3),
        nodes_explored=total_nodes,
        ind_cost_inr=ind_cost,
        pooled_cost_inr=round(pooled_cost_inr, 2),
        simulated_savings_inr=savings,
    )


async def run_pooling_benchmark_suite() -> list[PoolingBenchmarkRow]:
    now = datetime(2026, 12, 12, 12, 30, 0, tzinfo=IST_TZ)

    # Anchor campus coordinates (Hyderabad / Keesara)
    r_a = [17.5165, 78.6272]
    r_b = [17.5172, 78.6280]
    r_far = [17.5020, 78.6100]
    g_1 = [17.5230, 78.6338]
    g_2 = [17.5218, 78.6325]
    g_3 = [17.5205, 78.6312]

    scenarios: list[tuple[str, list[StopOrderSpec], float]] = [
        (
            "1_two_orders_same_rest_same_gate",
            [
                _make_order(1, "Mehfil", "Chicken Dum Biryani", "Hostel Gate 2", r_a, g_1, now),
                _make_order(2, "Mehfil", "Paneer Biryani", "Hostel Gate 2", r_a, g_1, now),
            ],
            1.0,
        ),
        (
            "2_multi_restaurant_to_campus",
            [
                _make_order(1, "Mehfil", "Chicken Dum Biryani", "Hostel Gate 2", r_a, g_1, now),
                _make_order(2, "Pista House", "Chicken Shawarma", "Hostel Gate 2", r_b, g_1, now),
                _make_order(3, "Far Cafe", "Pizza", "Main Gate", r_far, g_3, now),
            ],
            1.0,
        ),
        (
            "3_three_orders_nearby_gates",
            [
                _make_order(1, "Mehfil", "Biryani", "Hostel Gate 2", r_a, g_1, now),
                _make_order(2, "Mehfil", "Biryani", "Girls Hostel Gate", r_a, g_2, now),
                _make_order(3, "Mehfil", "Biryani", "Main Academic Gate", r_a, g_3, now),
            ],
            1.0,
        ),
        (
            "4_short_freshness_ice_cream",
            [
                _make_order(1, "Cream Stone", "Belgian Chocolate Ice Cream", "Hostel Gate 2", r_a, g_1, now),
                _make_order(2, "Mehfil", "Chicken Dum Biryani", "Hostel Gate 2", r_a, g_1, now, kpt_override=10.0),
            ],
            1.0,
        ),
        (
            "5_five_simultaneous_orders",
            [
                _make_order(i, "Mehfil" if i % 2 == 0 else "Pista House", "Biryani", "Hostel Gate 2", r_a if i % 2 == 0 else r_b, g_1 if i < 3 else g_2, now)
                for i in range(1, 6)
            ],
            1.0,
        ),
        (
            "6_ten_simultaneous_orders",
            [
                _make_order(i, "Mehfil" if i % 2 == 0 else "Pista House", "Biryani", f"Gate {i % 3 + 1}", r_a if i % 2 == 0 else r_b, [g_1, g_2, g_3][i % 3], now)
                for i in range(1, 11)
            ],
            1.0,
        ),
        (
            "7_twenty_simultaneous_orders",
            [
                _make_order(i, "Mehfil" if i % 2 == 0 else "Pista House", "Pizza" if i % 3 == 0 else "Biryani", f"Gate {i % 3 + 1}", r_a if i % 2 == 0 else r_b, [g_1, g_2, g_3][i % 3], now)
                for i in range(1, 21)
            ],
            1.0,
        ),
        (
            "8_traffic_congestion_pooled",
            [
                _make_order(1, "Mehfil", "Chicken Dum Biryani", "Hostel Gate 2", r_a, g_1, now),
                _make_order(2, "Mehfil", "Mutton Biryani", "Girls Hostel Gate", r_a, g_2, now),
            ],
            2.5,
        ),
        (
            "9_kitchen_delay_pooled",
            [
                _make_order(1, "Mehfil", "Chicken Dum Biryani", "Hostel Gate 2", r_a, g_1, now, kpt_override=16.0),
                _make_order(2, "Mehfil", "Pizza", "Hostel Gate 2", r_a, g_1, now, kpt_override=6.0),
            ],
            1.0,
        ),
        (
            "10_scheduled_lunch_hour_demand",
            [
                _make_order(i, "Mehfil", "Chicken Dum Biryani", "Hostel Gate 2" if i % 2 == 0 else "Girls Hostel Gate", r_a, g_1 if i % 2 == 0 else g_2, now, target_offset_mins=35.0)
                for i in range(1, 7)
            ],
            1.0,
        ),
    ]

    results: list[PoolingBenchmarkRow] = []
    for name, orders, traffic in scenarios:
        results.append(await _evaluate_scenario(name, orders, now, traffic_factor=traffic))
    return results


if __name__ == "__main__":
    rows = asyncio.run(run_pooling_benchmark_suite())
    for r in rows:
        print(
            f"{r.scenario} | orders={r.order_count} | riders={r.ind_riders_used}->{r.pooled_riders_used} | "
            f"dist={r.ind_distance_km}->{r.pooled_distance_km}km ({r.distance_reduction_pct}%) | "
            f"avg_eta={r.avg_order_eta_mins}m | viol={r.freshness_violations} | on_time={r.on_time_pct}% | "
            f"acc/rej={r.pooling_accepted}/{r.pooling_rejected} | cost={r.ind_cost_inr}->{r.pooled_cost_inr} | "
            f"savings=INR {r.simulated_savings_inr} | ms={r.search_exec_time_ms} | nodes={r.nodes_explored}"
        )
