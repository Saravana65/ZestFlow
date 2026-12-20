from __future__ import annotations

from typing import Any, Literal, Optional

from pydantic import BaseModel, Field

from models.reviews import ReviewSummaryResponse

DietaryType = Literal["VEG", "NON_VEG"]
LocationType = Literal["HOSTEL", "ACADEMIC", "GATE"]


class CampusLocation(BaseModel):
    location_id: str = Field(..., min_length=1)
    name: str = Field(..., min_length=1)
    gate_name: str = Field(..., min_length=1)
    location_type: LocationType
    display_address: str = Field(..., min_length=1)
    coords: list[float] = Field(..., min_length=2, max_length=2)
    campus_zone_id: str = Field(..., min_length=1)
    aliases: list[str] = Field(default_factory=list)


class CampusLocationsResponse(BaseModel):
    locations: list[CampusLocation]
    total: int = Field(..., ge=0)


class MenuItem(BaseModel):
    item_id: str = Field(..., min_length=1)
    restaurant_id: str = Field(..., min_length=1)
    name: str = Field(..., min_length=1)
    description: str = Field(..., min_length=1)
    category: str = Field(..., min_length=1)
    price_inr: float = Field(..., gt=0.0)
    image_url: str = Field(..., min_length=1)
    estimated_kpt_mins: float = Field(..., gt=0.0)
    freshness_limit_mins: float = Field(..., gt=0.0)
    available: bool = True
    dietary_type: DietaryType
    is_catalogue_estimate: bool = True
    review_summary: Optional[ReviewSummaryResponse] = None


class RestaurantSummary(BaseModel):
    restaurant_id: str = Field(..., min_length=1)
    name: str = Field(..., min_length=1)
    cuisine_categories: list[str] = Field(default_factory=list)
    image_url: str = Field(..., min_length=1)
    coords: list[float] = Field(..., min_length=2, max_length=2)
    available: bool = True
    estimated_kpt_mins: float = Field(..., gt=0.0)
    campus_zone_id: str = Field(..., min_length=1)
    address: str = Field(..., min_length=1)
    live_pulse_score: Optional[float] = Field(default=None, ge=1.0, le=5.0)
    review_tags: list[str] = Field(default_factory=list)
    is_demo_catalogue: bool = True
    # Additive customer display metadata derived from the same orderable menu.
    starting_price_inr: Optional[float] = Field(default=None, gt=0)
    is_veg_only: Optional[bool] = None
    available_menu_count: Optional[int] = Field(default=None, ge=0)
    review_summary: Optional[ReviewSummaryResponse] = None


class RestaurantsListResponse(BaseModel):
    restaurants: list[RestaurantSummary]
    total: int = Field(..., ge=0)


class RestaurantPulseResponse(BaseModel):
    restaurant_id: str = Field(..., min_length=1)
    restaurant_name: str = Field(..., min_length=1)
    live_pulse_score: Optional[float] = Field(default=None, ge=1.0, le=5.0)
    lifetime_avg_rating: Optional[float] = Field(default=None, ge=1.0, le=5.0)
    review_tags: list[str] = Field(default_factory=list)
    eligible_count: int = Field(..., ge=0)
    confidence: str
    preparation_performance: dict[str, Any] = Field(default_factory=dict)
    contains_demo_data: bool = False


class RestaurantDetailResponse(BaseModel):
    restaurant: RestaurantSummary
    menu: list[MenuItem]
    pulse: RestaurantPulseResponse


class RestaurantMenuResponse(BaseModel):
    restaurant_id: str = Field(..., min_length=1)
    restaurant_name: str = Field(..., min_length=1)
    items: list[MenuItem]
    total: int = Field(..., ge=0)


class CategorySummary(BaseModel):
    category_id: str = Field(..., min_length=1)
    name: str = Field(..., min_length=1)
    item_count: int = Field(..., ge=0)
    restaurant_count: int = Field(..., ge=0)
    image_url: str = Field(..., min_length=1)


class CategoriesListResponse(BaseModel):
    categories: list[CategorySummary]
    total: int = Field(..., ge=0)


class SearchResponse(BaseModel):
    query: str
    restaurants: list[RestaurantSummary]
    items: list[MenuItem]
    total_restaurants: int = Field(..., ge=0)
    total_items: int = Field(..., ge=0)


class OrderDetailView(BaseModel):
    order_id: str
    rider_id: Optional[str] = None
    restaurant: str
    food_item: str
    location: str
    restaurant_coords: list[float]
    drop_coords: list[float]
    state: str
    created_at: str
    target_time: Optional[str] = None
    kot_trigger_time: str
    kot_fired: bool
    kpt_remaining_mins: float = Field(..., ge=0.0)
    kpt_total_mins: float = Field(..., ge=0.0)
    live_eta_mins: float = Field(..., ge=0.0)
    freshness_limit_mins: float = Field(..., gt=0.0)
    freshness_remaining_mins: float = Field(..., ge=0.0)
    freshness_violated: bool = False
    live_pulse_score: Optional[float] = None
    review_tags: list[str] = Field(default_factory=list)
    is_pooled: bool
    pool_id: Optional[str] = None
    executed_algorithm: str = "A_STAR"
    rider_coords: Optional[list[float]] = None
    route_coords: list[list[float]] = Field(default_factory=list)
    restaurant_id: Optional[str] = None
    menu_item_id: Optional[str] = None
    location_id: Optional[str] = None
    campus_zone_id: Optional[str] = None
    price_inr: Optional[float] = None
    dietary_type: Optional[DietaryType] = None
    cancelled_at: Optional[str] = None
    can_cancel: Optional[bool] = None
    cancellation_deadline: Optional[str] = None
    cancellation_block_reason: Optional[str] = None


class OrderListResponse(BaseModel):
    orders: list[OrderDetailView]
    total: int = Field(..., ge=0)
    counts: dict[str, int] = Field(default_factory=dict)


class EligiblePoolingOpportunity(BaseModel):
    rider_id: str
    pool_id: Optional[str] = None
    rider_state: str
    current_order_ids: list[str]
    restaurants: list[str]
    drop_locations: list[str]
    campus_zone_ids: list[str]
    remaining_capacity: int = Field(..., ge=0)
    min_freshness_remaining_mins: float = Field(..., ge=0.0)
    eligible_for_pooling: bool
    reason: str


class EligiblePoolingResponse(BaseModel):
    active_algorithm: str
    opportunities: list[EligiblePoolingOpportunity]
    total_eligible_riders: int = Field(..., ge=0)
