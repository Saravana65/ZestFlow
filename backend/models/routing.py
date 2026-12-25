"""Pydantic schemas for ZestFlow 3.0 Phase 3 Routing Engine API."""
from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator

RoutingAlgorithmChoice = Literal[
    "DIJKSTRA",
    "A_STAR",
    "GBFS",
    "BIDIRECTIONAL_DIJKSTRA",
    "BIDIRECTIONAL_A_STAR",
    "ALT",
    "YENS_K_SHORTEST",
]

RoutingObjectiveChoice = Literal[
    "FASTEST_TIME",
    "SHORTEST_DISTANCE",
    "BALANCED",
    "CONGESTION_AVOIDING",
]


class CoordinatePoint(BaseModel):
    lat: float = Field(..., ge=-90.0, le=90.0)
    lon: float = Field(..., ge=-180.0, le=180.0)

    @field_validator("lat", "lon")
    @classmethod
    def _must_be_finite(cls, v: float) -> float:
        import math
        if not math.isfinite(v):
            raise ValueError("Coordinate must be finite")
        return v


class RouteComputeRequest(BaseModel):
    source: CoordinatePoint
    destination: CoordinatePoint
    algorithm: RoutingAlgorithmChoice = "BIDIRECTIONAL_A_STAR"
    objective: RoutingObjectiveChoice = "FASTEST_TIME"
    k_alternatives: int = Field(default=1, ge=1, le=5)
    departure_hour_ist: Optional[int] = Field(default=None, ge=0, le=23)


class RouteAlternativeItem(BaseModel):
    rank: int
    node_path: list[str]
    route_distance_meters: float
    estimated_travel_time_mins: float
    objective_cost: float
    route_geometry: list[list[float]]


class RouteComputeResponse(BaseModel):
    path_found: bool
    algorithm: str
    objective: str
    graph_version: str
    snapped_source_node: str
    snapped_destination_node: str
    route_distance_meters: float
    estimated_travel_time_mins: float
    objective_cost: float
    route_geometry: list[list[float]]
    node_path: list[str]
    alternatives: list[RouteAlternativeItem] = Field(default_factory=list)
    computation_time_ms: float
    nodes_expanded: int
    failure_reason: Optional[str] = None


class RoadGraphInfoResponse(BaseModel):
    graph_version: str
    node_count: int
    edge_count: int
    connected_components: int
    bounding_box: Optional[dict[str, float]]
    is_synthetic_fixture: bool = True
