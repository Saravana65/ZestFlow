from __future__ import annotations

from datetime import datetime, timedelta
from typing import Optional

from pydantic import BaseModel, Field

from core.geography import haversine_km
from core.graph import DirectedWeightedGraph

# Default upper-bound campus speed for admissible travel-time heuristics.
DEFAULT_UPPER_BOUND_SPEED_KMH = 60.0

# Illustrative Phase 3 simulation defaults (explicitly NOT validated food-safety telemetry)
SIMULATION_FRESHNESS_DEFAULTS_MINS: dict[str, tuple[float, float]] = {
    # category: (estimated_kpt_mins, estimated_freshness_limit_mins)
    "frozen": (4.0, 8.0),      # Ice cream / gelato / shakes: 5-10 min restrictive window
    "baked_hot": (6.0, 25.0),  # Pizza / dosa / shawarma / burger: 20-30 min window
    "sealed_hot": (8.0, 32.0), # Biryani / curries / rice bowls: 25-40 min window
}


class FreshnessEvaluation(BaseModel):
    food_ready_time: datetime
    predicted_pickup_time: datetime
    predicted_delivery_time: datetime
    freshness_limit_mins: float = Field(..., gt=0.0)
    elapsed_since_ready_mins: float = Field(..., ge=0.0)
    remaining_freshness_mins: float
    is_feasible: bool
    freshness_violation_mins: float = Field(..., ge=0.0)
    experimental_penalty_mins: float = Field(default=0.0, ge=0.0)
    is_simulation_estimate: bool = True


def classify_simulation_dish_defaults(food_item: str) -> tuple[float, float]:
    """
    Return illustrative simulation estimates (kpt_mins, freshness_limit_mins).
    Gemini telemetry replaces these estimates in Phase 4.
    """
    item = food_item.strip().lower()
    if any(w in item for w in ("ice cream", "sundae", "gelato", "shake", "kulfi", "cold coffee")):
        return SIMULATION_FRESHNESS_DEFAULTS_MINS["frozen"]
    if any(w in item for w in ("pizza", "dosa", "shawarma", "burger", "fries", "noodles", "roll")):
        return SIMULATION_FRESHNESS_DEFAULTS_MINS["baked_hot"]
    return SIMULATION_FRESHNESS_DEFAULTS_MINS["sealed_hot"]


def evaluate_order_freshness(
    food_ready_time: datetime,
    predicted_pickup_time: datetime,
    transit_duration_mins: float,
    freshness_limit_mins: float,
    penalty_weight: float = 0.0,
) -> FreshnessEvaluation:
    """
    Evaluate freshness feasibility starting from food_ready_time.
    Includes post-ready restaurant waiting time + delivery transport duration.
    """
    pickup_effective = max(food_ready_time, predicted_pickup_time)
    predicted_delivery_time = pickup_effective + timedelta(minutes=max(0.0, transit_duration_mins))
    elapsed_since_ready_mins = max(
        0.0, (predicted_delivery_time - food_ready_time).total_seconds() / 60.0
    )
    remaining = freshness_limit_mins - elapsed_since_ready_mins
    violation = max(0.0, elapsed_since_ready_mins - freshness_limit_mins)
    return FreshnessEvaluation(
        food_ready_time=food_ready_time,
        predicted_pickup_time=pickup_effective,
        predicted_delivery_time=predicted_delivery_time,
        freshness_limit_mins=freshness_limit_mins,
        elapsed_since_ready_mins=round(elapsed_since_ready_mins, 3),
        remaining_freshness_mins=round(remaining, 3),
        is_feasible=elapsed_since_ready_mins <= freshness_limit_mins + 1e-9,
        freshness_violation_mins=round(violation, 3),
        experimental_penalty_mins=round(penalty_weight * violation, 3),
    )


def compute_graph_upper_bound_speed_kmh(
    graph: DirectedWeightedGraph,
    requested_upper_bound_kmh: float = DEFAULT_UPPER_BOUND_SPEED_KMH,
) -> Optional[float]:
    """
    Determine a valid upper-bound travel speed (km/h) for an admissible time heuristic.
    Returns None if any available positive-distance edge has zero duration (requiring zero heuristic).
    """
    max_observed_kmh = requested_upper_bound_kmh
    for edges in graph.adj.values():
        for edge in edges:
            if not edge.available:
                continue
            if edge.distance_meters > 0.0 and edge.current_duration_seconds <= 1e-9:
                return None
            if edge.distance_meters > 0.0 and edge.current_duration_seconds > 0.0:
                edge_kmh = (edge.distance_meters / 1000.0) / (
                    edge.current_duration_seconds / 3600.0
                )
                if edge_kmh > max_observed_kmh:
                    max_observed_kmh = edge_kmh * 1.001
    return max_observed_kmh


def admissible_time_heuristic_mins(
    graph: DirectedWeightedGraph,
    node_id: str,
    goal_id: str,
    upper_bound_speed_kmh: Optional[float] = DEFAULT_UPPER_BOUND_SPEED_KMH,
) -> float:
    """
    Admissible remaining travel-time estimate in minutes:
    h(n) = (haversine_km(n, goal) / upper_bound_speed_kmh) * 60.0.
    Falls back to 0.0 if upper_bound_speed_kmh is None/non-positive.
    """
    if upper_bound_speed_kmh is None or upper_bound_speed_kmh <= 0.0:
        return 0.0
    if node_id == goal_id:
        return 0.0
    n1 = graph.nodes[node_id]
    n2 = graph.nodes[goal_id]
    dist_km = haversine_km(n1.lat, n1.lon, n2.lat, n2.lon)
    return (dist_km / upper_bound_speed_kmh) * 60.0
