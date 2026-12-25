"""Phase 6 Food Freshness Intelligence, Thermal Modelling & Quality-Aware Optimization.

All deterioration coefficients and thermal parameters are explicitly labeled as
hypothetical simulation estimates (NOT scientifically validated food-safety limits).
"""
from __future__ import annotations

import math
import time
from dataclasses import dataclass, field
from enum import Enum
from typing import Literal, Optional, Sequence

from core.allocation import (
    INFEASIBLE_COST,
    AllocationOrder,
    AllocationRider,
    AllocationStrategy,
    hungarian_solve,
)
from core.batching_vrp import (
    BatchOrder,
    BatchOptimizationResult,
    BatchRider,
    BatchingStrategy,
    OptimizedBatchRoute,
    optimize_batches,
)
from core.geography import haversine_km

FRESHNESS_MODEL_VERSION = "phase6-freshness-v1"


class DecayModelType(str, Enum):
    LINEAR = "LINEAR"
    EXPONENTIAL = "EXPONENTIAL"
    PIECEWISE = "PIECEWISE"


class QualityRiskLevel(str, Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class MultiObjectiveProfile(str, Enum):
    DISTANCE = "distance"
    TIME = "time"
    QUALITY = "quality"
    BALANCED = "balanced"
    DEADLINE = "deadline"


PACKAGING_INSULATION_FACTOR: dict[str, float] = {
    "standard": 1.0,
    "insulated_pouch": 0.72,
    "thermal_box": 0.55,
    "cold_pack": 0.50,
}


@dataclass(frozen=True)
class QualityProfile:
    category: str
    deterioration_k_per_min: float
    thermal_k_per_min: float
    initial_temp_c: float
    ambient_temp_c: float = 28.0
    quality_threshold: float = 0.60
    default_packaging: str = "insulated_pouch"
    provenance: str = "hypothetical_simulation_v1"
    is_food_safety_certified: bool = False


QUALITY_PROFILES: dict[str, QualityProfile] = {
    "ICE_CREAM": QualityProfile("ICE_CREAM", 0.064, 0.075, -14.0, 28.0, 0.60, "cold_pack"),
    "COLD_BEVERAGES": QualityProfile("COLD_BEVERAGES", 0.042, 0.045, 4.0, 28.0, 0.60, "cold_pack"),
    "COLD_DESSERTS": QualityProfile("COLD_DESSERTS", 0.036, 0.040, 6.0, 28.0, 0.60, "cold_pack"),
    "FRIED_SNACKS": QualityProfile("FRIED_SNACKS", 0.030, 0.032, 72.0, 28.0, 0.60, "standard"),
    "HOT_BEVERAGES": QualityProfile("HOT_BEVERAGES", 0.034, 0.038, 78.0, 28.0, 0.60, "insulated_pouch"),
    "BURGERS": QualityProfile("BURGERS", 0.024, 0.028, 68.0, 28.0, 0.60, "insulated_pouch"),
    "PIZZA": QualityProfile("PIZZA", 0.020, 0.024, 74.0, 28.0, 0.60, "thermal_box"),
    "INDIAN_BREADS": QualityProfile("INDIAN_BREADS", 0.026, 0.030, 70.0, 28.0, 0.60, "insulated_pouch"),
    "BIRYANI": QualityProfile("BIRYANI", 0.014, 0.018, 78.0, 28.0, 0.65, "thermal_box"),
    "RICE_MEALS": QualityProfile("RICE_MEALS", 0.016, 0.020, 75.0, 28.0, 0.60, "thermal_box"),
    "DEFAULT": QualityProfile("DEFAULT", 0.020, 0.025, 68.0, 28.0, 0.60, "insulated_pouch"),
}


def get_quality_profile(category: str) -> QualityProfile:
    return QUALITY_PROFILES.get(category.strip().upper(), QUALITY_PROFILES["DEFAULT"])


def compute_freshness_score(
    elapsed_mins: float,
    deterioration_k_per_min: float,
    *,
    initial_score: float = 1.0,
    model: DecayModelType = DecayModelType.EXPONENTIAL,
    plateau_mins: float = 3.0,
) -> float:
    """Compute bounded [0.0, 1.0] estimated freshness score."""
    if not math.isfinite(elapsed_mins) or elapsed_mins < 0.0:
        raise ValueError(f"elapsed_mins must be finite and >= 0, got {elapsed_mins!r}")
    if not math.isfinite(deterioration_k_per_min) or deterioration_k_per_min < 0.0:
        raise ValueError(f"deterioration_k_per_min must be finite and >= 0, got {deterioration_k_per_min!r}")
    if not math.isfinite(initial_score) or not (0.0 <= initial_score <= 1.0):
        raise ValueError(f"initial_score must be in [0, 1], got {initial_score!r}")

    if elapsed_mins == 0.0:
        return round(initial_score, 6)

    if model == DecayModelType.LINEAR:
        score = initial_score * (1.0 - deterioration_k_per_min * elapsed_mins)
    elif model == DecayModelType.PIECEWISE:
        if elapsed_mins <= plateau_mins:
            score = initial_score * (1.0 - 0.25 * deterioration_k_per_min * elapsed_mins)
        else:
            after_plateau = initial_score * (1.0 - 0.25 * deterioration_k_per_min * plateau_mins)
            extra_t = elapsed_mins - plateau_mins
            score = after_plateau * math.exp(-1.2 * deterioration_k_per_min * extra_t)
    else:
        score = initial_score * math.exp(-deterioration_k_per_min * elapsed_mins)

    return round(max(0.0, min(1.0, score)), 6)


def estimate_temperature_c(
    elapsed_mins: float,
    *,
    initial_temp_c: float,
    ambient_temp_c: float,
    thermal_k_per_min: float,
    packaging: str = "insulated_pouch",
    measured_temp_c: Optional[float] = None,
) -> tuple[float, bool]:
    """Newton's law of cooling/warming: T(t) = Ta + (T0 - Ta) * exp(-k * ins * t).

    Returns (temperature_c, is_simulated). If measured_temp_c is supplied, returns it
    with is_simulated=False. Never certifies food safety.
    """
    if measured_temp_c is not None:
        if not math.isfinite(measured_temp_c):
            raise ValueError("measured_temp_c must be finite")
        return round(float(measured_temp_c), 2), False

    if not math.isfinite(elapsed_mins) or elapsed_mins < 0.0:
        raise ValueError(f"elapsed_mins must be finite and >= 0, got {elapsed_mins!r}")
    if not math.isfinite(thermal_k_per_min) or thermal_k_per_min < 0.0:
        raise ValueError(f"thermal_k_per_min must be finite and >= 0, got {thermal_k_per_min!r}")

    ins = PACKAGING_INSULATION_FACTOR.get(packaging, 1.0)
    t_val = ambient_temp_c + (initial_temp_c - ambient_temp_c) * math.exp(
        -thermal_k_per_min * ins * elapsed_mins
    )
    return round(t_val, 2), True


@dataclass
class QualityAssessment:
    order_id: str
    category: str
    model_type: str
    model_version: str
    provenance: str
    packaging: str
    post_ready_wait_mins: float
    transit_mins: float
    total_elapsed_mins: float
    quality_at_pickup: float
    quality_at_delivery: float
    quality_loss: float
    quality_threshold: float
    threshold_violated: bool
    remaining_quality_budget_mins: float
    risk_level: QualityRiskLevel
    estimated_temp_c: float
    temp_is_simulated: bool
    sensitivity_low_k_score: float
    sensitivity_high_k_score: float


def assess_order_quality(
    order_id: str,
    category: str,
    *,
    post_ready_wait_mins: float,
    transit_mins: float,
    packaging: Optional[str] = None,
    model: DecayModelType = DecayModelType.EXPONENTIAL,
    ambient_temp_c: Optional[float] = None,
    measured_temp_c: Optional[float] = None,
) -> QualityAssessment:
    """Assess estimated quality at pickup/delivery, risk level, and +/-20% sensitivity."""
    prof = get_quality_profile(category)
    pkg = packaging or prof.default_packaging
    ins = PACKAGING_INSULATION_FACTOR.get(pkg, 1.0)
    eff_k = prof.deterioration_k_per_min * ins

    wait_m = max(0.0, float(post_ready_wait_mins))
    trans_m = max(0.0, float(transit_mins))
    tot_m = wait_m + trans_m

    q_pickup = compute_freshness_score(wait_m, eff_k, model=model)
    q_deliv = compute_freshness_score(tot_m, eff_k, model=model)
    q_loss = round(max(0.0, 1.0 - q_deliv), 6)

    # Remaining budget in minutes until score hits quality_threshold
    if eff_k > 0.0 and prof.quality_threshold > 0.0:
        max_mins = -math.log(prof.quality_threshold) / eff_k
    else:
        max_mins = 120.0
    rem_budget = round(max_mins - tot_m, 3)

    if q_deliv < prof.quality_threshold:
        risk = QualityRiskLevel.CRITICAL
    elif q_deliv < prof.quality_threshold + 0.10:
        risk = QualityRiskLevel.HIGH
    elif q_deliv < prof.quality_threshold + 0.22:
        risk = QualityRiskLevel.MEDIUM
    else:
        risk = QualityRiskLevel.LOW

    temp_c, is_sim = estimate_temperature_c(
        tot_m,
        initial_temp_c=prof.initial_temp_c,
        ambient_temp_c=ambient_temp_c if ambient_temp_c is not None else prof.ambient_temp_c,
        thermal_k_per_min=prof.thermal_k_per_min,
        packaging=pkg,
        measured_temp_c=measured_temp_c,
    )
    q_low_k = compute_freshness_score(tot_m, eff_k * 0.80, model=model)
    q_high_k = compute_freshness_score(tot_m, eff_k * 1.20, model=model)

    return QualityAssessment(
        order_id=order_id,
        category=prof.category,
        model_type=model.value,
        model_version=FRESHNESS_MODEL_VERSION,
        provenance=prof.provenance,
        packaging=pkg,
        post_ready_wait_mins=round(wait_m, 3),
        transit_mins=round(trans_m, 3),
        total_elapsed_mins=round(tot_m, 3),
        quality_at_pickup=q_pickup,
        quality_at_delivery=q_deliv,
        quality_loss=q_loss,
        quality_threshold=prof.quality_threshold,
        threshold_violated=(q_deliv < prof.quality_threshold),
        remaining_quality_budget_mins=rem_budget,
        risk_level=risk,
        estimated_temp_c=temp_c,
        temp_is_simulated=is_sim,
        sensitivity_low_k_score=q_low_k,
        sensitivity_high_k_score=q_high_k,
    )


@dataclass(frozen=True)
class PrepSyncRecommendation:
    order_id: str
    estimated_kpt_mins: float
    rider_eta_mins: float
    recommended_kot_delay_mins: float
    expected_food_wait_mins: float
    expected_rider_wait_mins: float
    sync_status: str  # "SYNCED" | "DELAY_KOT" | "RIDER_LATE"


def synchronize_preparation(
    order_id: str,
    *,
    estimated_kpt_mins: float,
    rider_eta_mins: float,
) -> PrepSyncRecommendation:
    """Coordinate KOT release vs rider ETA to minimize post-ready food waiting."""
    kpt = max(0.0, float(estimated_kpt_mins))
    eta = max(0.0, float(rider_eta_mins))
    if eta > kpt + 1.0:
        # Rider arrives after prep would finish: recommend delaying KOT release
        delay_kot = round(eta - kpt, 2)
        return PrepSyncRecommendation(
            order_id=order_id,
            estimated_kpt_mins=kpt,
            rider_eta_mins=eta,
            recommended_kot_delay_mins=delay_kot,
            expected_food_wait_mins=0.0,
            expected_rider_wait_mins=0.0,
            sync_status="DELAY_KOT",
        )
    rider_wait = round(max(0.0, kpt - eta), 2)
    return PrepSyncRecommendation(
        order_id=order_id,
        estimated_kpt_mins=kpt,
        rider_eta_mins=eta,
        recommended_kot_delay_mins=0.0,
        expected_food_wait_mins=0.0,
        expected_rider_wait_mins=rider_wait,
        sync_status="SYNCED" if rider_wait <= 2.0 else "RIDER_EARLY",
    )


def prioritize_orders_for_quality(
    orders: Sequence[dict],
    *,
    aging_weight: float = 0.08,
) -> list[dict]:
    """Rank orders by quality urgency + deadline slack + aging (prevents starvation)."""
    scored: list[tuple[float, dict]] = []
    for o in orders:
        prof = get_quality_profile(o.get("category", "DEFAULT"))
        est_transit = float(o.get("est_transit_mins", 10.0))
        wait_m = float(o.get("waiting_mins", 0.0))
        cust_prio = int(o.get("priority", 1))
        qa = assess_order_quality(
            o["order_id"], prof.category, post_ready_wait_mins=wait_m, transit_mins=est_transit
        )
        # Higher urgency score = higher priority
        urgency = (
            2.0 * (1.0 - qa.quality_at_delivery)
            + 0.4 * max(0.0, 1.0 - qa.remaining_quality_budget_mins / 20.0)
            + 0.3 * max(0, cust_prio - 1)
            + aging_weight * wait_m
        )
        scored.append((urgency, {**o, "priority_score": round(urgency, 4), "risk_level": qa.risk_level.value}))
    scored.sort(key=lambda item: -item[0])
    return [item[1] for item in scored]


def allocate_riders_quality_aware(
    riders: Sequence[AllocationRider],
    orders: Sequence[AllocationOrder],
    categories: dict[str, str],
    *,
    use_scipy: bool = False,
) -> dict:
    """Quality-aware global 1-to-1 rider allocation using Hungarian or SciPy solver."""
    t0 = time.perf_counter()
    r_cnt, o_cnt = len(riders), len(orders)
    if r_cnt == 0 or o_cnt == 0:
        return {"assignments": [], "unassigned": [o.order_id for o in orders], "solver_ms": 0.0}

    mat: list[list[float]] = []
    meta: list[list[Optional[QualityAssessment]]] = []
    for r in riders:
        c_row: list[float] = []
        m_row: list[Optional[QualityAssessment]] = []
        for o in orders:
            if not r.available or r.max_capacity < o.required_capacity or o.assignment_status != "PENDING":
                c_row.append(INFEASIBLE_COST)
                m_row.append(None)
                continue
            d_r_to_rest = haversine_km(r.lat, r.lon, o.restaurant_lat, o.restaurant_lon)
            d_rest_to_cust = haversine_km(o.restaurant_lat, o.restaurant_lon, o.customer_lat, o.customer_lon)
            pickup_mins = (d_r_to_rest / max(5.0, r.speed_kmh)) * 60.0
            transit_mins = (d_rest_to_cust / max(5.0, r.speed_kmh)) * 60.0
            post_ready_wait = max(0.0, pickup_mins - o.prep_remaining_mins)
            qa = assess_order_quality(
                o.order_id,
                categories.get(o.order_id, "DEFAULT"),
                post_ready_wait_mins=post_ready_wait,
                transit_mins=transit_mins,
            )
            # Soft quality-aware normalized cost + pickup time + workload
            cost = 0.50 * qa.quality_loss + 0.35 * (pickup_mins / 15.0) + 0.15 * (r.current_workload / 5.0)
            if qa.threshold_violated:
                cost += 2.0
            c_row.append(round(max(0.001, cost), 6))
            m_row.append(qa)
        mat.append(c_row)
        meta.append(m_row)

    if use_scipy:
        from scipy.optimize import linear_sum_assignment
        ri_arr, ci_arr = linear_sum_assignment(mat)
        pairs = [(int(ri), int(ci)) for ri, ci in zip(ri_arr, ci_arr)]
    else:
        pairs = hungarian_solve(mat)

    assignments = []
    assigned_o = set()
    for ri, oi in pairs:
        if mat[ri][oi] >= INFEASIBLE_COST * 0.5:
            continue
        qa = meta[ri][oi]
        assigned_o.add(orders[oi].order_id)
        assignments.append(
            {
                "rider_id": riders[ri].rider_id,
                "order_id": orders[oi].order_id,
                "cost": mat[ri][oi],
                "quality_at_delivery": qa.quality_at_delivery if qa else None,
                "risk_level": qa.risk_level.value if qa else None,
            }
        )
    return {
        "assignments": assignments,
        "unassigned": [o.order_id for o in orders if o.order_id not in assigned_o],
        "solver_ms": round((time.perf_counter() - t0) * 1000.0, 4),
    }


def optimize_batches_quality_aware(
    riders: Sequence[BatchRider],
    orders: Sequence[BatchOrder],
    categories: dict[str, str],
    *,
    profile: MultiObjectiveProfile = MultiObjectiveProfile.QUALITY,
    time_limit_seconds: float = 1.5,
) -> dict:
    """Quality-aware multi-order batching integrating Phase 5 OR-Tools & Phase 6 decay."""
    if profile == MultiObjectiveProfile.DISTANCE:
        strat = BatchingStrategy.OR_TOOLS_VRP
    elif profile == MultiObjectiveProfile.TIME:
        strat = BatchingStrategy.GREEDY_BATCHING
    else:
        strat = BatchingStrategy.HYBRID_DBSCAN_VRP

    # Feasibility-based quality protection: reserve dedicated single-order trips only for
    # ultra-perishable items (k >= 0.05, e.g. ICE_CREAM) up to half the fleet when orders > riders,
    # allowing compatible orders to batch under a tighter max_orders_per_batch=3 limit.
    sensitive_orders: list[BatchOrder] = []
    poolable_orders: list[BatchOrder] = []
    if profile == MultiObjectiveProfile.QUALITY:
        max_dedicated = len(riders) if len(orders) <= len(riders) else max(1, len(riders) // 2)
        for o in orders:
            prof = get_quality_profile(categories.get(o.order_id, "DEFAULT"))
            if prof.deterioration_k_per_min >= 0.05 and len(sensitive_orders) < max_dedicated:
                sensitive_orders.append(o)
            else:
                poolable_orders.append(o)
    else:
        poolable_orders = list(orders)

    routes: list[OptimizedBatchRoute] = []
    used_riders: set[str] = set()
    unassigned: list[str] = []

    if sensitive_orders:
        sens_res = optimize_batches(
            riders,
            sensitive_orders,
            strategy=BatchingStrategy.INDEPENDENT,
            max_orders_per_batch=1,
            time_limit_seconds=time_limit_seconds,
        )
        routes.extend(sens_res.routes)
        used_riders.update(rt.rider_id for rt in sens_res.routes)
        unassigned.extend(sens_res.unassigned_order_ids)

    rem_riders = [r for r in riders if r.rider_id not in used_riders]
    if poolable_orders and rem_riders:
        pool_res = optimize_batches(
            rem_riders,
            poolable_orders,
            strategy=strat,
            max_orders_per_batch=3 if profile == MultiObjectiveProfile.QUALITY else 4,
            time_limit_seconds=time_limit_seconds,
        )
        routes.extend(pool_res.routes)
        unassigned.extend(pool_res.unassigned_order_ids)
    else:
        unassigned.extend(o.order_id for o in poolable_orders)

    # Evaluate quality at delivery for every assigned order across all stops
    orders_map = {o.order_id: o for o in orders}
    q_scores: list[float] = []
    violations = 0
    for rt in routes:
        pickup_arr: dict[str, float] = {}
        for s in rt.stops:
            if s.stop_type == "PICKUP":
                pickup_arr[s.order_id] = s.arrival_mins
            elif s.stop_type == "DROP":
                o = orders_map[s.order_id]
                p_arr = pickup_arr.get(s.order_id, o.prep_ready_mins)
                wait_after_ready = max(0.0, p_arr - o.prep_ready_mins)
                transit = max(0.0, s.arrival_mins - p_arr)
                qa = assess_order_quality(
                    o.order_id,
                    categories.get(o.order_id, "DEFAULT"),
                    post_ready_wait_mins=wait_after_ready,
                    transit_mins=transit,
                )
                q_scores.append(qa.quality_at_delivery)
                if qa.threshold_violated:
                    violations += 1

    return {
        "profile": profile.value,
        "routes": routes,
        "assigned_count": sum(len(rt.order_ids) for rt in routes),
        "unassigned_order_ids": unassigned,
        "total_distance_meters": round(sum(rt.total_distance_meters for rt in routes), 2),
        "total_duration_mins": round(sum(rt.total_duration_mins for rt in routes), 3),
        "mean_quality_at_delivery": round(sum(q_scores) / len(q_scores), 4) if q_scores else 0.0,
        "min_quality_at_delivery": round(min(q_scores), 4) if q_scores else 0.0,
        "quality_violations": violations,
    }
