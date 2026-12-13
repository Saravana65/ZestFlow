from __future__ import annotations

from enum import Enum
from typing import Optional

from pydantic import BaseModel, Field


class OrderState(str, Enum):
    SCHEDULED_HOLD = "SCHEDULED_HOLD"
    KOT_FIRED_PREPARING = "KOT_FIRED_PREPARING"
    RIDER_WAITING_AT_RESTAURANT = "RIDER_WAITING_AT_RESTAURANT"
    OUT_FOR_DELIVERY = "OUT_FOR_DELIVERY"
    DELIVERED = "DELIVERED"
    CANCELLED = "CANCELLED"


class RiderState(str, Enum):
    IDLE = "IDLE"
    EN_ROUTE_TO_PICKUP = "EN_ROUTE_TO_PICKUP"
    RIDER_WAITING_AT_RESTAURANT = "RIDER_WAITING_AT_RESTAURANT"
    OUT_FOR_DELIVERY = "OUT_FOR_DELIVERY"


class AlgorithmMode(str, Enum):
    A_STAR = "A_STAR"
    GREEDY_BEST_FIRST = "GREEDY_BEST_FIRST"


class RiderSnapshot(BaseModel):
    rider_id: str
    lat: float = Field(..., ge=-90.0, le=90.0)
    lon: float = Field(..., ge=-180.0, le=180.0)
    bearing: float = Field(..., ge=0.0, lt=360.0)
    speed_kmh: float = Field(..., ge=0.0)
    state: RiderState
    route_version: int = Field(..., ge=0)
    route_coords: list[list[float]]
    segment_traffic_multipliers: list[float]
    current_segment_idx: int = Field(..., ge=0)
    segment_progress: float = Field(..., ge=0.0, le=1.0)
    pooled_order_ids: list[str]
    live_eta_mins: float = Field(..., ge=0.0)
    g_cost: float = Field(..., ge=0.0)
    h_cost: float = Field(..., ge=0.0)


class OrderSnapshot(BaseModel):
    order_id: str
    rider_id: Optional[str] = None
    restaurant: str
    food_item: str
    location: str
    restaurant_coords: list[float]
    drop_coords: list[float]
    state: OrderState
    created_at: str
    target_time: Optional[str] = None
    kot_trigger_time: str
    kot_fired: bool
    kpt_remaining_mins: float = Field(..., ge=0.0)
    live_eta_mins: float = Field(..., ge=0.0)
    freshness_limit_mins: float = Field(..., gt=0.0)
    freshness_remaining_mins: float = Field(..., ge=0.0)
    live_pulse_score: Optional[float] = None
    review_tags: list[str] = Field(default_factory=list)
    is_pooled: bool
    cancelled_at: Optional[str] = None
    can_cancel: Optional[bool] = None
    cancellation_deadline: Optional[str] = None
    cancellation_block_reason: Optional[str] = None


class SimulationSnapshot(BaseModel):
    sim_time: str
    active_algorithm: AlgorithmMode
    riders: list[RiderSnapshot]
    orders: list[OrderSnapshot]


class CreateOrderResponse(BaseModel):
    success: bool = True
    order_id: str
    state: OrderState


class CancelOrderResponse(BaseModel):
    success: bool = True
    order_id: str
    state: OrderState
    cancelled_at: Optional[str] = None
    message: Optional[str] = None


class ChaosSuccessResponse(BaseModel):
    success: bool = True
    message: str


class SpawnPoolOrderResponse(BaseModel):
    success: bool = True
    order_id: str
    state: OrderState
    rider_id: Optional[str] = None
    is_pooled: bool


class SimulationControlResponse(BaseModel):
    success: bool = True
    running: bool
    sim_time: str


class HealthResponse(BaseModel):
    status: str
    running: bool
    demo_mode: bool
    sim_time: str
    active_algorithm: AlgorithmMode
    active_orders: int
    riders: int
