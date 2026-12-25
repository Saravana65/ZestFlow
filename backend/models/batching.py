"""Pydantic schemas for ZestFlow 3.0 Phase 5 Batching & OR-Tools VRP API."""
from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field

BatchingStrategyChoice = Literal[
    "INDEPENDENT",
    "GREEDY_BATCHING",
    "CLARKE_WRIGHT",
    "OR_TOOLS_VRP",
    "HYBRID_DBSCAN_VRP",
]


class ClusterRequestOrder(BaseModel):
    order_id: str = Field(..., min_length=1)
    pickup_lat: float = Field(..., ge=-90.0, le=90.0)
    pickup_lon: float = Field(..., ge=-180.0, le=180.0)
    delivery_lat: float = Field(..., ge=-90.0, le=90.0)
    delivery_lon: float = Field(..., ge=-180.0, le=180.0)


class ClusterPreviewRequest(BaseModel):
    orders: list[ClusterRequestOrder]
    eps_km: float = Field(default=0.8, gt=0.0, le=25.0)
    min_samples: int = Field(default=2, ge=1, le=20)
    mode: Literal["pickup", "delivery", "corridor"] = "corridor"


class BatchRiderInput(BaseModel):
    rider_id: str = Field(..., min_length=1)
    lat: float = Field(..., ge=-90.0, le=90.0)
    lon: float = Field(..., ge=-180.0, le=180.0)
    available: bool = True
    vehicle_capacity: int = Field(default=3, ge=1, le=10)
    speed_kmh: float = Field(default=24.0, gt=0.0)
    max_route_duration_mins: float = Field(default=90.0, gt=0.0)


class BatchOrderInput(BaseModel):
    order_id: str = Field(..., min_length=1)
    pickup_lat: float = Field(..., ge=-90.0, le=90.0)
    pickup_lon: float = Field(..., ge=-180.0, le=180.0)
    delivery_lat: float = Field(..., ge=-90.0, le=90.0)
    delivery_lon: float = Field(..., ge=-180.0, le=180.0)
    prep_ready_mins: float = Field(default=4.0, ge=0.0)
    deadline_mins: float = Field(default=35.0, gt=0.0)
    demand: int = Field(default=1, ge=1, le=10)
    service_mins: float = Field(default=1.5, ge=0.0)
    status: str = "PENDING"
    assigned_rider_id: Optional[str] = None


class BatchOptimizeRequest(BaseModel):
    riders: list[BatchRiderInput]
    orders: list[BatchOrderInput]
    strategy: BatchingStrategyChoice = "OR_TOOLS_VRP"
    max_orders_per_batch: int = Field(default=4, ge=1, le=8)
    time_limit_seconds: float = Field(default=2.0, gt=0.0, le=10.0)
    use_road_graph: bool = False
