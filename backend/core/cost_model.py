from __future__ import annotations

from dataclasses import dataclass
from typing import Sequence

from pydantic import BaseModel, Field


@dataclass(frozen=True)
class CostModelConfig:
    # Weighted multi-objective weights
    weight_duration_mins: float = 1.0
    weight_distance_km: float = 0.4
    weight_rider_dispatch: float = 8.0
    weight_extra_waiting_mins: float = 1.2
    weight_detour_km: float = 0.6
    weight_scheduled_lateness_mins: float = 3.0

    # Illustrative simulated delivery cost parameters (NOT real Swiggy pricing/payouts)
    simulated_base_fee_inr: float = 25.0
    simulated_per_km_inr: float = 8.0
    simulated_per_min_inr: float = 0.5
    simulated_pool_overhead_inr: float = 5.0


class PlanCostBreakdown(BaseModel):
    total_duration_mins: float = Field(..., ge=0.0)
    total_distance_km: float = Field(..., ge=0.0)
    riders_used: int = Field(..., ge=1)
    extra_waiting_mins: float = Field(..., ge=0.0)
    detour_km: float = Field(..., ge=0.0)
    scheduled_lateness_mins: float = Field(..., ge=0.0)
    objective_score: float = Field(..., ge=0.0)
    simulated_delivery_cost_inr: float = Field(..., ge=0.0)
    is_simulated_estimate: bool = True


class SavingsReport(BaseModel):
    independent_distance_km: float = Field(..., ge=0.0)
    pooled_distance_km: float = Field(..., ge=0.0)
    independent_cost_inr: float = Field(..., ge=0.0)
    pooled_cost_inr: float = Field(..., ge=0.0)
    estimated_savings_inr: float
    distance_reduction_pct: float
    rider_trips_avoided: int
    per_order_cost_inr: dict[str, float]
    is_simulated_estimate: bool = True


def calculate_simulated_delivery_cost_inr(
    distance_km: float,
    duration_mins: float,
    riders_used: int,
    order_count: int,
    config: CostModelConfig = CostModelConfig(),
) -> float:
    """Illustrative simulated delivery fee model (not Swiggy pricing or rider compensation)."""
    base = riders_used * config.simulated_base_fee_inr
    variable = (distance_km * config.simulated_per_km_inr) + (
        duration_mins * config.simulated_per_min_inr
    )
    multi_stop_overhead = max(0, order_count - riders_used) * config.simulated_pool_overhead_inr
    return round(base + variable + multi_stop_overhead, 2)


def evaluate_plan_cost(
    total_duration_mins: float,
    total_distance_km: float,
    riders_used: int,
    order_count: int,
    extra_waiting_mins: float = 0.0,
    detour_km: float = 0.0,
    scheduled_lateness_mins: float = 0.0,
    config: CostModelConfig = CostModelConfig(),
) -> PlanCostBreakdown:
    objective = (
        config.weight_duration_mins * total_duration_mins
        + config.weight_distance_km * total_distance_km
        + config.weight_rider_dispatch * riders_used
        + config.weight_extra_waiting_mins * extra_waiting_mins
        + config.weight_detour_km * detour_km
        + config.weight_scheduled_lateness_mins * scheduled_lateness_mins
    )
    sim_cost = calculate_simulated_delivery_cost_inr(
        distance_km=total_distance_km,
        duration_mins=total_duration_mins,
        riders_used=riders_used,
        order_count=order_count,
        config=config,
    )
    return PlanCostBreakdown(
        total_duration_mins=round(total_duration_mins, 3),
        total_distance_km=round(total_distance_km, 3),
        riders_used=riders_used,
        extra_waiting_mins=round(extra_waiting_mins, 3),
        detour_km=round(detour_km, 3),
        scheduled_lateness_mins=round(scheduled_lateness_mins, 3),
        objective_score=round(objective, 3),
        simulated_delivery_cost_inr=sim_cost,
    )


def compare_pooled_vs_independent(
    order_ids: Sequence[str],
    pooled_breakdown: PlanCostBreakdown,
    independent_breakdowns: Sequence[PlanCostBreakdown],
    order_direct_distances_km: dict[str, float],
) -> tuple[bool, SavingsReport]:
    """
    Compare a feasible pooled plan against independent dedicated deliveries.
    Returns (should_pool, SavingsReport). Pooling is preferred only when its
    objective_score strictly improves upon independent delivery.
    """
    ind_dist = sum(b.total_distance_km for b in independent_breakdowns)
    ind_cost = sum(b.simulated_delivery_cost_inr for b in independent_breakdowns)
    ind_obj = sum(b.objective_score for b in independent_breakdowns)
    ind_riders = sum(b.riders_used for b in independent_breakdowns)

    savings_inr = round(ind_cost - pooled_breakdown.simulated_delivery_cost_inr, 2)
    dist_reduction_pct = (
        round(((ind_dist - pooled_breakdown.total_distance_km) / ind_dist) * 100.0, 2)
        if ind_dist > 1e-6
        else 0.0
    )
    trips_avoided = max(0, ind_riders - pooled_breakdown.riders_used)

    # Proportional per-order simulated cost allocation by direct trip distance
    total_direct = sum(max(0.1, order_direct_distances_km.get(oid, 1.0)) for oid in order_ids)
    per_order_cost = {
        oid: round(
            pooled_breakdown.simulated_delivery_cost_inr
            * (max(0.1, order_direct_distances_km.get(oid, 1.0)) / total_direct),
            2,
        )
        for oid in order_ids
    }

    report = SavingsReport(
        independent_distance_km=round(ind_dist, 3),
        pooled_distance_km=round(pooled_breakdown.total_distance_km, 3),
        independent_cost_inr=round(ind_cost, 2),
        pooled_cost_inr=round(pooled_breakdown.simulated_delivery_cost_inr, 2),
        estimated_savings_inr=savings_inr,
        distance_reduction_pct=dist_reduction_pct,
        rider_trips_avoided=trips_avoided,
        per_order_cost_inr=per_order_cost,
    )
    # Reject pseudo-pools that increase total route distance (e.g. deadhead sequential round-trips)
    should_pool = (
        pooled_breakdown.objective_score < ind_obj - 1e-6
        and pooled_breakdown.total_distance_km <= ind_dist + 0.05
    )
    return should_pool, report
