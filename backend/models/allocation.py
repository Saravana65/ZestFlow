"""Pydantic schemas for ZestFlow 3.0 Phase 4 Rider Allocation API."""
from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field

AllocationStrategyChoice = Literal[
    "FIRST_AVAILABLE",
    "NEAREST_AVAILABLE",
    "GREEDY_MIN_COST",
    "HUNGARIAN",
]

AllocationProfileChoice = Literal[
    "balanced",
    "fastest_pickup",
    "fairness_weighted",
    "deadline_priority",
]


class AllocationRiderInput(BaseModel):
    rider_id: str = Field(..., min_length=1)
    lat: float = Field(..., ge=-90.0, le=90.0)
    lon: float = Field(..., ge=-180.0, le=180.0)
    available: bool = True
    current_workload: int = Field(default=0, ge=0)
    max_capacity: int = Field(default=1, ge=0)
    speed_kmh: float = Field(default=24.0, gt=0.0)
    vehicle_category: str = "e_bike"


class AllocationOrderInput(BaseModel):
    order_id: str = Field(..., min_length=1)
    restaurant_lat: float = Field(..., ge=-90.0, le=90.0)
    restaurant_lon: float = Field(..., ge=-180.0, le=180.0)
    customer_lat: float = Field(..., ge=-90.0, le=90.0)
    customer_lon: float = Field(..., ge=-180.0, le=180.0)
    prep_remaining_mins: float = Field(default=5.0, ge=0.0)
    deadline_mins: float = Field(default=30.0, gt=0.0)
    priority: int = Field(default=1, ge=1, le=5)
    required_capacity: int = Field(default=1, ge=1)
    assignment_status: str = "PENDING"
    current_rider_id: Optional[str] = None


class AllocationRequest(BaseModel):
    riders: list[AllocationRiderInput]
    orders: list[AllocationOrderInput]
    strategy: AllocationStrategyChoice = "HUNGARIAN"
    profile: AllocationProfileChoice = "balanced"
    use_road_graph: bool = False


class AllocationPairResponse(BaseModel):
    rider_id: str
    order_id: str
    total_cost: float
    pickup_travel_mins: float


class AllocationFairnessResponse(BaseModel):
    mean_workload: float
    workload_variance: float
    jains_fairness_index: float
    gini_coefficient: float
    max_workload: int
    min_workload: int


class AllocationResponse(BaseModel):
    batch_id: Optional[str] = None
    persisted: bool = False
    strategy: str
    profile: str
    assignments: list[AllocationPairResponse]
    unassigned_order_ids: list[str]
    idle_rider_ids: list[str]
    total_cost: float
    mean_cost: float
    max_cost: float
    total_pickup_travel_mins: float
    fairness: AllocationFairnessResponse
    matrix_build_ms: float
    solver_ms: float
    total_ms: float
