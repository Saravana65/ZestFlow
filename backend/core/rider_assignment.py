from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Optional, Sequence

from core.cost_model import PlanCostBreakdown
from core.geography import haversine_km
from core.pool_manager import PoolManager, PoolRecord, PoolStatus
from core.pooling import PoolingDecision, PoolingEngine, RiderCandidateState
from core.route_optimizer import OptimizedStopPlan, StopOrderSpec


@dataclass
class AssignmentResult:
    accepted: bool
    mode: str  # "POOLED" | "IDLE_RIDER" | "NEW_RIDER" | "REJECTED"
    rider_id: Optional[str]
    pool_record: Optional[PoolRecord]
    plan: OptimizedStopPlan
    plan_cost: PlanCostBreakdown
    decision: Optional[PoolingDecision] = None
    reason: str = ""


class RiderAssignmentEngine:
    """
    Intelligent rider selection & reassignment engine evaluating:
    - Active pool compatibility (detour, pickup ETA, freshness, carrying capacity)
    - Nearest available IDLE rider (distance & arrival time to restaurant)
    - Overflow simulated rider creation when all riders are busy/incompatible
    """

    def __init__(
        self,
        pooling_engine: PoolingEngine,
        pool_manager: PoolManager,
    ) -> None:
        self.pooling_engine = pooling_engine
        self.pool_manager = pool_manager

    def select_best_idle_rider(
        self,
        idle_riders: Sequence[RiderCandidateState],
        restaurant_coords: list[float],
    ) -> Optional[RiderCandidateState]:
        if not idle_riders:
            return None
        return min(
            idle_riders,
            key=lambda r: haversine_km(
                r.lat, r.lon, restaurant_coords[0], restaurant_coords[1]
            ),
        )

    async def assign_order(
        self,
        new_order: StopOrderSpec,
        all_riders: Sequence[RiderCandidateState],
        now: datetime,
        active_zone_orders: int,
        create_rider_coords: Optional[list[float]] = None,
        reconstruct_geometry: bool = True,
    ) -> AssignmentResult:
        active_riders = [r for r in all_riders if not r.is_idle]
        idle_riders = [r for r in all_riders if r.is_idle]

        best_idle = self.select_best_idle_rider(idle_riders, new_order.restaurant_coords)
        fallback_coords = (
            [best_idle.lat, best_idle.lon]
            if best_idle is not None
            else (create_rider_coords or list(new_order.restaurant_coords))
        )

        decision = await self.pooling_engine.evaluate_order_pooling(
            new_order=new_order,
            candidate_riders=active_riders,
            idle_rider_coords=fallback_coords,
            now=now,
            active_zone_orders=active_zone_orders,
            reconstruct_geometry=reconstruct_geometry,
        )

        if decision.should_pool and decision.target_rider_id is not None:
            target_rider = next(
                r for r in active_riders if r.rider_id == decision.target_rider_id
            )
            combined_orders = list(target_rider.existing_orders) + [new_order]
            order_etas = self._extract_order_etas(decision.plan, now)
            existing_pool = self.pool_manager.get_pool_for_rider(target_rider.rider_id)

            if existing_pool is not None:
                pool_rec = self.pool_manager.update_pool(
                    pool_id=existing_pool.pool_id,
                    order_ids=[o.order_id for o in combined_orders],
                    pickup_locations=[o.restaurant_coords for o in combined_orders],
                    delivery_locations=[o.drop_coords for o in combined_orders],
                    stop_sequence=decision.plan.stop_sequence,
                    estimated_distance_m=decision.plan.total_distance_km * 1000.0,
                    estimated_duration_mins=decision.plan.total_duration_mins,
                    order_etas_mins=order_etas,
                    freshness_feasible=True,
                    savings_report=decision.savings_report,
                    executed_algorithm=decision.plan.executed_algorithm,
                )
            else:
                pool_rec = self.pool_manager.create_pool(
                    rider_id=target_rider.rider_id,
                    order_ids=[o.order_id for o in combined_orders],
                    pickup_locations=[o.restaurant_coords for o in combined_orders],
                    delivery_locations=[o.drop_coords for o in combined_orders],
                    stop_sequence=decision.plan.stop_sequence,
                    estimated_distance_m=decision.plan.total_distance_km * 1000.0,
                    estimated_duration_mins=decision.plan.total_duration_mins,
                    order_etas_mins=order_etas,
                    freshness_feasible=True,
                    created_at=now,
                    status=PoolStatus.ASSIGNED,
                    savings_report=decision.savings_report,
                    executed_algorithm=decision.plan.executed_algorithm,
                )

            return AssignmentResult(
                accepted=True,
                mode="POOLED",
                rider_id=target_rider.rider_id,
                pool_record=pool_rec,
                plan=decision.plan,
                plan_cost=decision.plan_cost,
                decision=decision,
                reason=decision.reason,
            )

        if not decision.plan.feasible:
            # If the chosen idle rider was too far to meet freshness, spawn a new simulated rider at pickup
            if best_idle is not None:
                spawn_coords = create_rider_coords or list(new_order.restaurant_coords)
                ded_plan, ded_cost = await self.pooling_engine.evaluate_dedicated_plan(
                    order=new_order,
                    rider_coords=spawn_coords,
                    now=now,
                    active_zone_orders=active_zone_orders,
                    reconstruct_geometry=reconstruct_geometry,
                )
                if ded_plan.feasible:
                    pool_rec = self.pool_manager.create_pool(
                        rider_id=None,
                        order_ids=[new_order.order_id],
                        pickup_locations=[new_order.restaurant_coords],
                        delivery_locations=[new_order.drop_coords],
                        stop_sequence=ded_plan.stop_sequence,
                        estimated_distance_m=ded_plan.total_distance_km * 1000.0,
                        estimated_duration_mins=ded_plan.total_duration_mins,
                        order_etas_mins=self._extract_order_etas(ded_plan, now),
                        freshness_feasible=True,
                        created_at=now,
                        status=PoolStatus.ASSIGNED,
                        savings_report=None,
                        executed_algorithm=ded_plan.executed_algorithm,
                    )
                    return AssignmentResult(
                        accepted=True,
                        mode="NEW_RIDER",
                        rider_id=None,
                        pool_record=pool_rec,
                        plan=ded_plan,
                        plan_cost=ded_cost,
                        decision=decision,
                        reason="Idle rider too far for freshness deadline; dispatched new simulated rider",
                    )

            return AssignmentResult(
                accepted=False,
                mode="REJECTED",
                rider_id=None,
                pool_record=None,
                plan=decision.plan,
                plan_cost=decision.plan_cost,
                decision=decision,
                reason=decision.plan.failure_reason or "Freshness or route constraint infeasible",
            )

        chosen_mode = "IDLE_RIDER" if best_idle is not None else "NEW_RIDER"
        chosen_rider_id = best_idle.rider_id if best_idle is not None else None
        order_etas = self._extract_order_etas(decision.plan, now)

        pool_rec = self.pool_manager.create_pool(
            rider_id=chosen_rider_id,
            order_ids=[new_order.order_id],
            pickup_locations=[new_order.restaurant_coords],
            delivery_locations=[new_order.drop_coords],
            stop_sequence=decision.plan.stop_sequence,
            estimated_distance_m=decision.plan.total_distance_km * 1000.0,
            estimated_duration_mins=decision.plan.total_duration_mins,
            order_etas_mins=order_etas,
            freshness_feasible=True,
            created_at=now,
            status=PoolStatus.ASSIGNED,
            savings_report=None,
            executed_algorithm=decision.plan.executed_algorithm,
        )

        return AssignmentResult(
            accepted=True,
            mode=chosen_mode,
            rider_id=chosen_rider_id,
            pool_record=pool_rec,
            plan=decision.plan,
            plan_cost=decision.plan_cost,
            decision=decision,
            reason=f"Assigned dedicated {chosen_mode.lower()}",
        )

    @staticmethod
    def _extract_order_etas(plan: OptimizedStopPlan, now: datetime) -> dict[str, float]:
        if plan.freshness_report is None:
            return {}
        return {
            oid: max(0.0, (ev.predicted_delivery_time - now).total_seconds() / 60.0)
            for oid, ev in plan.freshness_report.per_order.items()
        }
