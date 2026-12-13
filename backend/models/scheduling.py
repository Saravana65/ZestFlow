from __future__ import annotations

from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

ScheduleStatus = Literal[
    "SCHEDULED_HOLD",
    "KOT_FIRED",
    "PREPARING",
    "IN_TRANSIT",
    "COMPLETED",
    "CANCELLED",
    "RESCHEDULED",
]

DeliveryRiskCategory = Literal[
    "ON_TRACK",
    "AT_RISK",
    "EXPECTED_LATE",
    "DELIVERED_ON_TIME",
    "DELIVERED_LATE",
]


class CampusBreakProfile(BaseModel):
    """Configurable campus break window profile (never hardcodes a real institution timetable)."""

    break_name: str
    start_hour: int = Field(..., ge=0, le=23)
    start_minute: int = Field(..., ge=0, le=59)
    end_hour: int = Field(..., ge=0, le=23)
    end_minute: int = Field(..., ge=0, le=59)
    expected_demand_multiplier: float = Field(default=1.0, ge=0.5, le=5.0)
    default_pooling_window_mins: float = Field(default=10.0, gt=0.0, le=30.0)


DEFAULT_CAMPUS_BREAK_PROFILES: tuple[CampusBreakProfile, ...] = (
    CampusBreakProfile(
        break_name="BREAKFAST",
        start_hour=8,
        start_minute=0,
        end_hour=9,
        end_minute=30,
        expected_demand_multiplier=1.1,
    ),
    CampusBreakProfile(
        break_name="MORNING_BREAK",
        start_hour=10,
        start_minute=45,
        end_hour=11,
        end_minute=15,
        expected_demand_multiplier=1.2,
    ),
    CampusBreakProfile(
        break_name="LUNCH_BREAK",
        start_hour=12,
        start_minute=30,
        end_hour=14,
        end_minute=0,
        expected_demand_multiplier=1.5,
        default_pooling_window_mins=10.0,
    ),
    CampusBreakProfile(
        break_name="EVENING_SNACKS",
        start_hour=16,
        start_minute=30,
        end_hour=17,
        end_minute=30,
        expected_demand_multiplier=1.25,
    ),
    CampusBreakProfile(
        break_name="DINNER",
        start_hour=19,
        start_minute=30,
        end_hour=21,
        end_minute=30,
        expected_demand_multiplier=1.4,
    ),
)


class ScheduledOrderPlan(BaseModel):
    order_id: str
    restaurant_id: str
    restaurant_name: str
    restaurant_branch_id: str
    food_item: str
    location: str
    created_at: str
    target_time: Optional[str] = None
    estimated_kpt_mins: float = Field(..., ge=0.0)
    min_kpt_mins: float = Field(..., ge=0.0)
    max_kpt_mins: float = Field(..., ge=0.0)
    prep_uncertainty_mins: float = Field(default=0.0, ge=0.0)
    prep_provenance: str = "RULE_BASED_ESTIMATE"
    estimated_transit_mins: float = Field(..., ge=0.0)
    rider_approach_mins: float = Field(default=1.0, ge=0.0)
    operational_buffer_mins: float = Field(default=5.0, ge=0.0)
    handover_buffer_mins: float = Field(default=1.5, ge=0.0)
    kot_trigger_time: str
    estimated_food_ready_time: str
    planned_rider_dispatch_time: str
    estimated_pickup_time: str
    predicted_delivery_time: str
    freshness_deadline: str
    freshness_limit_mins: float = Field(..., gt=0.0)
    kitchen_slot_key: str
    delivery_slot_key: str
    planned_pool_id: Optional[str] = None
    assigned_rider_id: Optional[str] = None
    campus_break_tag: Optional[str] = None
    kot_fired: bool = False
    rider_dispatched: bool = False
    schedule_status: ScheduleStatus = "SCHEDULED_HOLD"
    revision: int = Field(default=1, ge=1)


class DynamicETABreakdown(BaseModel):
    order_id: str
    state: str
    live_eta_mins: float = Field(..., ge=0.0)
    predicted_delivery_time: str
    g_cost_mins: float = Field(..., ge=0.0)
    h_cost_mins: float = Field(..., ge=0.0)
    remaining_hold_mins: float = Field(default=0.0, ge=0.0)
    remaining_prep_mins: float = Field(default=0.0, ge=0.0)
    remaining_approach_mins: float = Field(default=0.0, ge=0.0)
    remaining_transit_mins: float = Field(default=0.0, ge=0.0)
    handover_mins: float = Field(default=0.0, ge=0.0)


class DeliveryPrediction(BaseModel):
    order_id: str
    predicted_arrival: str
    requested_arrival: Optional[str] = None
    expected_lateness_mins: float = 0.0
    expected_earliness_mins: float = 0.0
    scheduling_slack_mins: float = 0.0
    prep_uncertainty_mins: float = Field(default=0.0, ge=0.0)
    transit_uncertainty_mins: float = Field(default=0.0, ge=0.0)
    risk_category: DeliveryRiskCategory = "ON_TRACK"
    on_time_probability: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    probability_model: str = "HEURISTIC_RISK_ONLY"


class DeliverySlotInfo(BaseModel):
    slot_key: str
    slot_start: str
    slot_end: str
    max_capacity: int
    reserved_count: int
    remaining_capacity: int
    kitchen_remaining_capacity: int
    available: bool
    campus_break_tag: Optional[str] = None


class SlotsResponse(BaseModel):
    restaurant: str
    slot_minutes: int
    sim_time: str
    slots: list[DeliverySlotInfo]


class KitchenCapacityResponse(BaseModel):
    restaurant_id: str
    slot_key: str
    slot_minutes: int
    max_concurrent_capacity: int
    active_kitchen_orders: int
    waiting_kitchen_orders: int
    scheduled_workload: int
    available_slots: int
    kitchen_delay_active_mins: float = 0.0
    estimated_processing_rate_per_hr: float
    is_simulation_parameter: bool = True


class ScheduleEstimateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    restaurant: Optional[str] = Field(default=None, min_length=1, max_length=120)
    food_item: Optional[str] = Field(default=None, min_length=1, max_length=120)
    location: Optional[str] = Field(default=None, min_length=1, max_length=120)
    restaurant_id: Optional[str] = Field(default=None, min_length=1, max_length=64)
    menu_item_id: Optional[str] = Field(default=None, min_length=1, max_length=64)
    location_id: Optional[str] = Field(default=None, min_length=1, max_length=64)
    target_time: Optional[datetime] = None
    kpt_mins: Optional[float] = Field(default=None, ge=0.0, le=180.0)
    transit_mins: Optional[float] = Field(default=None, ge=0.0, le=180.0)

    @field_validator("target_time")
    @classmethod
    def _check_tz(cls, v: Optional[datetime]) -> Optional[datetime]:
        if v is not None and (v.tzinfo is None or v.utcoffset() is None):
            raise ValueError("target_time must be timezone-aware ISO 8601")
        return v

    @model_validator(mode="after")
    def _validate_identifiers_or_names(self) -> "ScheduleEstimateRequest":
        if not (self.restaurant or self.restaurant_id):
            raise ValueError("Provide either restaurant or restaurant_id")
        if not (self.food_item or self.menu_item_id):
            raise ValueError("Provide either food_item or menu_item_id")
        if not (self.location or self.location_id):
            raise ValueError("Provide either location or location_id")
        return self


class ScheduleEstimateResponse(BaseModel):
    feasible: bool
    restaurant: str
    food_item: str
    target_time: Optional[str] = None
    kot_trigger_time: str
    estimated_food_ready_time: str
    planned_rider_dispatch_time: str
    predicted_delivery_time: str
    estimated_kpt_mins: float
    min_kpt_mins: float
    max_kpt_mins: float
    estimated_transit_mins: float
    operational_buffer_mins: float
    handover_buffer_mins: float
    freshness_limit_mins: float
    kitchen_slot_available: bool
    delivery_slot_available: bool
    alternative_slots: list[str] = Field(default_factory=list)
    reason: Optional[str] = None


class RescheduleOrderRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    order_id: str = Field(..., min_length=1, max_length=64)
    new_target_time: datetime

    @field_validator("new_target_time")
    @classmethod
    def _check_tz(cls, v: datetime) -> datetime:
        if v.tzinfo is None or v.utcoffset() is None:
            raise ValueError("new_target_time must be timezone-aware ISO 8601")
        return v


class CancelScheduledOrderRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    order_id: str = Field(..., min_length=1, max_length=64)
    reason: Optional[str] = Field(default=None, max_length=240)


class ScheduledOrderDetailResponse(BaseModel):
    plan: ScheduledOrderPlan
    eta: DynamicETABreakdown
    prediction: DeliveryPrediction


class ScheduleActionResponse(BaseModel):
    success: bool = True
    order_id: str
    schedule_status: ScheduleStatus
    message: str
    plan: Optional[ScheduledOrderPlan] = None
