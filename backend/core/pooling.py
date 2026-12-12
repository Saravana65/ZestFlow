from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from typing import Optional, Sequence

from core.clustering import (
    ClusterOrderPoint,
    ClusteringConfig,
    find_geographic_pool_candidates,
)
from core.cost_model import (
    CostModelConfig,
    PlanCostBreakdown,
    SavingsReport,
    compare_pooled_vs_independent,
    evaluate_plan_cost,
)
from core.geography import haversine_km
from core.route_optimizer import (
    MultiStopRouteOptimizer,
    OptimizedStopPlan,
    StopOrderSpec,
)


@dataclass
class RiderCandidateState:
    rider_id: str
    lat: float
    lon: float
    is_idle: bool
    carrying_capacity: int
    existing_orders: list[StopOrderSpec]
    independent_cost_breakdowns: list[PlanCostBreakdown] = field(default_factory=list)


@dataclass
class PoolingDecision:
    should_pool: bool
    target_rider_id: Optional[str]
    plan: OptimizedStopPlan
    plan_cost: PlanCostBreakdown
    savings_report: Optional[SavingsReport] = None
    rejected_candidates: int = 0
    reason: str = ""


class PoolingEngine:
    """
    Production-style simulation pooling engine that evaluates candidate riders,
    multi-stop sequences, hard freshness deadlines, and cost-model savings before
    selecting between pooling and dedicated dispatch.
    """

    def __init__(
        self,
        route_optimizer: MultiStopRouteOptimizer,
        clustering_config: Optional[ClusteringConfig] = None,
        cost_config: Optional[CostModelConfig] = None,
        max_capacity: int = 3,
    ) -> None:
        self.route_optimizer = route_optimizer
        self.clustering_config = clustering_config or ClusteringConfig()
        self.cost_config = cost_config or CostModelConfig()
        self.max_capacity = max_capacity
        self.accepted_pools: int = 0
        self.rejected_pool_attempts: int = 0

    async def evaluate_dedicated_plan(
        self,
        order: StopOrderSpec,
        rider_coords: list[float],
        now: datetime,
        active_zone_orders: int,
        traffic_factor: float = 1.0,
        reconstruct_geometry: bool = True,
    ) -> tuple[OptimizedStopPlan, PlanCostBreakdown]:
        plan = await self.route_optimizer.optimize(
            orders=[order],
            rider_start_coords=rider_coords,
            rider_start_time=now,
            rider_capacity=self.max_capacity,
            active_zone_orders=active_zone_orders,
            traffic_factor=traffic_factor,
            reconstruct_geometry=reconstruct_geometry,
        )
        wait_mins = 0.0
        lateness_mins = 0.0
        if plan.freshness_report is not None:
            wait_mins = plan.freshness_report.total_waiting_mins
            lateness_mins = plan.freshness_report.total_lateness_mins
        breakdown = evaluate_plan_cost(
            total_duration_mins=plan.total_duration_mins,
            total_distance_km=plan.total_distance_km,
            riders_used=1,
            order_count=1,
            extra_waiting_mins=wait_mins,
            detour_km=0.0,
            scheduled_lateness_mins=lateness_mins,
            config=self.cost_config,
        )
        return plan, breakdown

    async def evaluate_order_pooling(
        self,
        new_order: StopOrderSpec,
        candidate_riders: Sequence[RiderCandidateState],
        idle_rider_coords: list[float],
        now: datetime,
        active_zone_orders: int,
        reconstruct_geometry: bool = True,
    ) -> PoolingDecision:
        """
        Evaluate dedicated delivery against all compatible active rider pools
        (including mid-route insertion) and select the lowest-cost feasible plan.
        """
        ded_plan, ded_cost = await self.evaluate_dedicated_plan(
            order=new_order,
            rider_coords=idle_rider_coords,
            now=now,
            active_zone_orders=active_zone_orders,
            reconstruct_geometry=reconstruct_geometry,
        )

        # Geographically filter candidate riders using clustering utility
        new_pt = ClusterOrderPoint(
            order_id=new_order.order_id,
            restaurant=new_order.restaurant,
            location=new_order.location,
            restaurant_coords=new_order.restaurant_coords,
            drop_coords=new_order.drop_coords,
        )

        # Bound pooling search space to top-K nearest geographically compatible riders
        ranked_riders = sorted(
            (r for r in candidate_riders if not r.is_idle and any(not o.already_delivered for o in r.existing_orders)),
            key=lambda r: haversine_km(
                r.lat,
                r.lon,
                new_order.restaurant_coords[0],
                new_order.restaurant_coords[1],
            ),
        )[:5]

        best_decision: Optional[PoolingDecision] = None
        rejected_count = 0

        for rider in ranked_riders:
            active_batch = [o for o in rider.existing_orders if not o.already_delivered]
            in_bag = sum(1 for o in active_batch if o.already_picked_up)
            # Ensure rider won't exceed carrying capacity even if all pending orders are picked up
            if len(active_batch) >= rider.carrying_capacity or in_bag >= rider.carrying_capacity:
                rejected_count += 1
                continue

            existing_pts = [
                ClusterOrderPoint(
                    order_id=o.order_id,
                    restaurant=o.restaurant,
                    location=o.location,
                    restaurant_coords=o.restaurant_coords,
                    drop_coords=o.drop_coords,
                )
                for o in active_batch
            ]
            geo_matches = find_geographic_pool_candidates(
                new_pt, existing_pts, config=self.clustering_config
            )
            if not geo_matches:
                rejected_count += 1
                continue

            combined_orders = list(active_batch) + [new_order]
            # Respect explicit AI/food-profile pooling suitability constraints for cold/sensitive items
            if (
                new_order.pooling_suitability == "LOW"
                and new_order.freshness_limit_mins <= 12.0
                and len(active_batch) > 0
            ):
                # Extra cold-chain guard: evaluate strictly; reject if pickup requires detour from another restaurant
                different_restaurant = any(
                    o.restaurant.strip().lower() != new_order.restaurant.strip().lower()
                    for o in active_batch
                )
                if different_restaurant:
                    rejected_count += 1
                    continue

            pool_plan = await self.route_optimizer.optimize(
                orders=combined_orders,
                rider_start_coords=[rider.lat, rider.lon],
                rider_start_time=now,
                rider_capacity=rider.carrying_capacity,
                active_zone_orders=active_zone_orders,
                reconstruct_geometry=reconstruct_geometry,
            )
            if not pool_plan.feasible or pool_plan.freshness_report is None:
                rejected_count += 1
                continue

            # Compute independent baselines for existing orders + new order
            ind_breakdowns: list[PlanCostBreakdown] = []
            direct_dists: dict[str, float] = {}
            for existing_o in active_batch:
                d_km = haversine_km(
                    existing_o.restaurant_coords[0],
                    existing_o.restaurant_coords[1],
                    existing_o.drop_coords[0],
                    existing_o.drop_coords[1],
                )
                direct_dists[existing_o.order_id] = d_km
                _, b_ind = await self.evaluate_dedicated_plan(
                    order=existing_o,
                    rider_coords=[rider.lat, rider.lon],
                    now=now,
                    active_zone_orders=active_zone_orders,
                    reconstruct_geometry=False,
                )
                ind_breakdowns.append(b_ind)

            direct_dists[new_order.order_id] = haversine_km(
                new_order.restaurant_coords[0],
                new_order.restaurant_coords[1],
                new_order.drop_coords[0],
                new_order.drop_coords[1],
            )
            ind_breakdowns.append(ded_cost)

            ind_total_dist = sum(b.total_distance_km for b in ind_breakdowns)
            detour_km = max(0.0, pool_plan.total_distance_km - max(b.total_distance_km for b in ind_breakdowns))

            pool_cost = evaluate_plan_cost(
                total_duration_mins=pool_plan.total_duration_mins,
                total_distance_km=pool_plan.total_distance_km,
                riders_used=1,
                order_count=len(combined_orders),
                extra_waiting_mins=pool_plan.freshness_report.total_waiting_mins,
                detour_km=detour_km,
                scheduled_lateness_mins=pool_plan.freshness_report.total_lateness_mins,
                config=self.cost_config,
            )
            should_pool, savings = compare_pooled_vs_independent(
                order_ids=[o.order_id for o in combined_orders],
                pooled_breakdown=pool_cost,
                independent_breakdowns=ind_breakdowns,
                order_direct_distances_km=direct_dists,
            )
            if not should_pool:
                rejected_count += 1
                continue

            if best_decision is None or pool_cost.objective_score < best_decision.plan_cost.objective_score:
                best_decision = PoolingDecision(
                    should_pool=True,
                    target_rider_id=rider.rider_id,
                    plan=pool_plan,
                    plan_cost=pool_cost,
                    savings_report=savings,
                    rejected_candidates=rejected_count,
                    reason=(
                        f"Pooled {len(combined_orders)} orders onto {rider.rider_id} "
                        f"(distance_reduction={savings.distance_reduction_pct}%, "
                        f"savings=INR {savings.estimated_savings_inr})"
                    ),
                )

        self.rejected_pool_attempts += rejected_count
        if best_decision is not None:
            self.accepted_pools += 1
            best_decision.rejected_candidates = rejected_count
            return best_decision

        return PoolingDecision(
            should_pool=False,
            target_rider_id=None,
            plan=ded_plan,
            plan_cost=ded_cost,
            savings_report=None,
            rejected_candidates=rejected_count,
            reason="Assigned dedicated rider (no feasible cost-saving pool candidate)",
        )

    async def evaluate_scheduled_window_cohorts(
        self,
        scheduled_orders: Sequence[StopOrderSpec],
        rider_start_coords: list[float],
        now: datetime,
        window_tolerance_mins: float = 15.0,
    ) -> list[tuple[list[StopOrderSpec], OptimizedStopPlan]]:
        """
        Group scheduled orders with compatible target_time windows and campus locations,
        without delaying any order past its delivery deadline.
        """
        eligible = [o for o in scheduled_orders if o.target_time is not None]
        eligible.sort(key=lambda o: o.target_time)  # type: ignore[arg-type]

        assigned_ids: set[str] = set()
        cohorts: list[tuple[list[StopOrderSpec], OptimizedStopPlan]] = []

        for idx, anchor in enumerate(eligible):
            if anchor.order_id in assigned_ids:
                continue
            batch = [anchor]
            assigned_ids.add(anchor.order_id)

            for other in eligible[idx + 1 :]:
                if other.order_id in assigned_ids or len(batch) >= self.max_capacity:
                    continue
                assert anchor.target_time is not None and other.target_time is not None
                diff_mins = abs((other.target_time - anchor.target_time).total_seconds() / 60.0)
                if diff_mins > window_tolerance_mins:
                    continue

                pt_a = ClusterOrderPoint(
                    anchor.order_id, anchor.restaurant, anchor.location,
                    anchor.restaurant_coords, anchor.drop_coords,
                )
                pt_b = ClusterOrderPoint(
                    other.order_id, other.restaurant, other.location,
                    other.restaurant_coords, other.drop_coords,
                )
                if not find_geographic_pool_candidates(pt_a, [pt_b], config=self.clustering_config):
                    continue

                test_batch = batch + [other]
                plan = await self.route_optimizer.optimize(
                    orders=test_batch,
                    rider_start_coords=rider_start_coords,
                    rider_start_time=now,
                    rider_capacity=self.max_capacity,
                    active_zone_orders=len(eligible),
                    reconstruct_geometry=False,
                )
                # Do not delay any scheduled order past its target deadline
                if (
                    plan.feasible
                    and plan.freshness_report is not None
                    and plan.freshness_report.total_lateness_mins <= 0.5
                ):
                    batch = test_batch
                    assigned_ids.add(other.order_id)

            final_plan = await self.route_optimizer.optimize(
                orders=batch,
                rider_start_coords=rider_start_coords,
                rider_start_time=now,
                rider_capacity=self.max_capacity,
                active_zone_orders=len(eligible),
                reconstruct_geometry=True,
            )
            cohorts.append((batch, final_plan))

        return cohorts
