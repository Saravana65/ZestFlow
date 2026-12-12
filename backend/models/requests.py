from __future__ import annotations

import math
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


def _validate_coord_pair(coord: list[float], label: str = "coordinate") -> list[float]:
    if not isinstance(coord, (list, tuple)) or len(coord) != 2:
        raise ValueError(f"{label} must be a [latitude, longitude] pair")
    lat, lon = coord[0], coord[1]
    if (
        isinstance(lat, bool)
        or isinstance(lon, bool)
        or not isinstance(lat, (int, float))
        or not isinstance(lon, (int, float))
    ):
        raise ValueError(f"{label} values must be numeric")
    lat_f, lon_f = float(lat), float(lon)
    if math.isnan(lat_f) or math.isinf(lat_f) or math.isnan(lon_f) or math.isinf(lon_f):
        raise ValueError(f"{label} values must be finite")
    if not (-90.0 <= lat_f <= 90.0):
        raise ValueError(f"{label} latitude must be between -90 and 90")
    if not (-180.0 <= lon_f <= 180.0):
        raise ValueError(f"{label} longitude must be between -180 and 180")
    return [round(lat_f, 6), round(lon_f, 6)]


def _validate_non_empty_str(value: str, field_name: str) -> str:
    if not isinstance(value, str):
        raise ValueError(f"{field_name} must be a string")
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"{field_name} must not be empty")
    return cleaned


class OrderBaseRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    restaurant: Optional[str] = Field(default=None, min_length=1, max_length=120)
    food_item: Optional[str] = Field(default=None, min_length=1, max_length=120)
    location: Optional[str] = Field(default=None, min_length=1, max_length=120)
    restaurant_id: Optional[str] = Field(default=None, min_length=1, max_length=64)
    menu_item_id: Optional[str] = Field(default=None, min_length=1, max_length=64)
    location_id: Optional[str] = Field(default=None, min_length=1, max_length=64)
    target_time: Optional[datetime] = None
    restaurant_coords: Optional[list[float]] = None
    drop_coords: Optional[list[float]] = None
    route_coords: Optional[list[list[float]]] = None
    kpt_mins: Optional[float] = Field(default=None, ge=0.0, le=180.0)
    freshness_limit_mins: Optional[float] = Field(default=None, gt=0.0, le=180.0)

    @field_validator("restaurant", "food_item", "location", "restaurant_id", "menu_item_id", "location_id")
    @classmethod
    def check_non_empty(cls, value: Optional[str], info) -> Optional[str]:
        if value is None:
            return None
        return _validate_non_empty_str(value, info.field_name)

    @field_validator("target_time")
    @classmethod
    def check_timezone_aware(cls, value: Optional[datetime]) -> Optional[datetime]:
        if value is None:
            return None
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("target_time must be timezone-aware ISO 8601 (e.g. +05:30 or Z)")
        return value

    @field_validator("restaurant_coords", "drop_coords")
    @classmethod
    def check_single_coord(cls, value: Optional[list[float]], info) -> Optional[list[float]]:
        if value is None:
            return None
        return _validate_coord_pair(value, info.field_name)

    @field_validator("route_coords")
    @classmethod
    def check_route_coords(cls, value: Optional[list[list[float]]]) -> Optional[list[list[float]]]:
        if value is None:
            return None
        if len(value) < 2:
            raise ValueError("route_coords must contain at least 2 [lat, lon] coordinates")
        return [_validate_coord_pair(pt, f"route_coords[{idx}]") for idx, pt in enumerate(value)]

    @model_validator(mode="after")
    def check_coord_pairing(self) -> "OrderBaseRequest":
        if not self.restaurant and not self.restaurant_id:
            raise ValueError("Either restaurant or restaurant_id must be provided")
        if not self.food_item and not self.menu_item_id:
            raise ValueError("Either food_item or menu_item_id must be provided")
        if not self.location and not self.location_id:
            raise ValueError("Either location or location_id must be provided")
        if (self.restaurant_coords is None) != (self.drop_coords is None):
            raise ValueError(
                "restaurant_coords and drop_coords must both be provided when specifying endpoint coordinates"
            )
        return self


class CreateOrderRequest(OrderBaseRequest):
    pass


class SpawnPoolOrderRequest(OrderBaseRequest):
    pass


class TrafficChaosRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    rider_id: str = Field(..., min_length=1, max_length=64)
    route_version: int = Field(..., ge=1)
    segment_index: int = Field(..., ge=0)
    traffic_multiplier: float = Field(..., ge=1.0, le=50.0)

    @field_validator("rider_id")
    @classmethod
    def check_rider_id(cls, value: str) -> str:
        return _validate_non_empty_str(value, "rider_id")

    @field_validator("traffic_multiplier")
    @classmethod
    def check_finite_multiplier(cls, value: float) -> float:
        if math.isnan(value) or math.isinf(value):
            raise ValueError("traffic_multiplier must be finite")
        return float(value)


class KitchenDelayRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    order_id: str = Field(..., min_length=1, max_length=64)
    delay_minutes: float = Field(..., gt=0.0, le=180.0)

    @field_validator("order_id")
    @classmethod
    def check_order_id(cls, value: str) -> str:
        return _validate_non_empty_str(value, "order_id")

    @field_validator("delay_minutes")
    @classmethod
    def check_finite_delay(cls, value: float) -> float:
        if math.isnan(value) or math.isinf(value):
            raise ValueError("delay_minutes must be finite")
        return float(value)
