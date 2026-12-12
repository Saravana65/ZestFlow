from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Callable, Optional, Sequence, TypeVar

T = TypeVar("T")

# Campus anchor (Keesara / Cheeryal / GCET Hyderabad campus zone)
CAMPUS_CENTER: list[float] = [17.5205, 78.6312]
DEFAULT_CAMPUS_RADIUS_KM: float = 25.0


@dataclass(frozen=True)
class CampusGateInfo:
    gate_id: str
    canonical_name: str
    lat: float
    lon: float
    display_address: str
    aliases: tuple[str, ...] = ()


CAMPUS_GATES: tuple[CampusGateInfo, ...] = (
    CampusGateInfo(
        gate_id="GATE_HOSTEL_2",
        canonical_name="Hostel Gate 2",
        lat=17.5230,
        lon=78.6338,
        display_address="Hostel Gate 2, Campus Zone, Cheeryal, Keesara, Telangana, India",
        aliases=("hostel gate 2", "boys hostel gate 2", "bh2 gate"),
    ),
    CampusGateInfo(
        gate_id="GATE_GIRLS_HOSTEL",
        canonical_name="Girls Hostel Gate",
        lat=17.5218,
        lon=78.6325,
        display_address="Girls Hostel Gate, Campus Zone, Cheeryal, Keesara, Telangana, India",
        aliases=("girls hostel gate", "gh gate"),
    ),
    CampusGateInfo(
        gate_id="GATE_ACADEMIC_MAIN",
        canonical_name="Main Academic Block Gate",
        lat=17.5205,
        lon=78.6312,
        display_address="Main Academic Block Gate, Cheeryal, Keesara, Telangana, India",
        aliases=("main academic block gate", "academic block gate", "academic block c"),
    ),
    CampusGateInfo(
        gate_id="GATE_CAMPUS_MAIN",
        canonical_name="Campus Main Gate",
        lat=17.5198,
        lon=78.6305,
        display_address="Campus Main Gate, Cheeryal, Keesara, Telangana, India",
        aliases=("campus main gate", "gcet main gate"),
    ),
)


def validate_lat_lon(lat: float, lon: float) -> tuple[float, float]:
    """Validate and round a WGS84 [latitude, longitude] pair."""
    if (
        isinstance(lat, bool)
        or isinstance(lon, bool)
        or not isinstance(lat, (int, float))
        or not isinstance(lon, (int, float))
    ):
        raise ValueError("Latitude and longitude must be numeric")
    lat_f = float(lat)
    lon_f = float(lon)
    if math.isnan(lat_f) or math.isinf(lat_f) or math.isnan(lon_f) or math.isinf(lon_f):
        raise ValueError("Latitude and longitude must be finite numbers")
    if not (-90.0 <= lat_f <= 90.0):
        raise ValueError(f"Latitude {lat_f} out of range [-90, 90]")
    if not (-180.0 <= lon_f <= 180.0):
        raise ValueError(f"Longitude {lon_f} out of range [-180, 180]")
    return round(lat_f, 6), round(lon_f, 6)


def to_osrm_lon_lat(coord: Sequence[float]) -> tuple[float, float]:
    """Convert contract [lat, lon] coordinate to OSRM (lon, lat) tuple."""
    if len(coord) != 2:
        raise ValueError("Coordinate must contain exactly 2 elements [lat, lon]")
    lat, lon = validate_lat_lon(coord[0], coord[1])
    return lon, lat


def from_osrm_lon_lat(coord: Sequence[float]) -> list[float]:
    """Convert GeoJSON/OSRM [lon, lat] coordinate to contract [lat, lon]."""
    if len(coord) != 2:
        raise ValueError("OSRM coordinate must contain exactly 2 elements [lon, lat]")
    lat, lon = validate_lat_lon(coord[1], coord[0])
    return [lat, lon]


def from_osrm_geojson_line(coords: Sequence[Sequence[float]]) -> list[list[float]]:
    """Convert a GeoJSON LineString [[lon, lat], ...] into contract [[lat, lon], ...]."""
    if len(coords) < 2:
        raise ValueError("Route geometry must contain at least 2 coordinates")
    return [from_osrm_lon_lat(pt) for pt in coords]


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Compute great-circle distance in kilometers between two WGS84 points."""
    earth_radius_km = 6371.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)

    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return earth_radius_km * c


def compute_bearing(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Compute initial forward azimuth bearing in degrees [0, 360)."""
    if abs(lat2 - lat1) < 1e-12 and abs(lon2 - lon1) < 1e-12:
        return 0.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_lambda = math.radians(lon2 - lon1)

    y = math.sin(d_lambda) * math.cos(phi2)
    x = math.cos(phi1) * math.sin(phi2) - math.sin(phi1) * math.cos(phi2) * math.cos(d_lambda)
    bearing_deg = (math.degrees(math.atan2(y, x)) + 360.0) % 360.0
    return round(bearing_deg, 2) % 360.0


def is_within_campus_radius(
    coord: Sequence[float],
    center: Sequence[float] = CAMPUS_CENTER,
    radius_km: float = DEFAULT_CAMPUS_RADIUS_KM,
) -> bool:
    """Check whether a [lat, lon] coordinate lies within campus delivery radius."""
    lat, lon = validate_lat_lon(coord[0], coord[1])
    c_lat, c_lon = validate_lat_lon(center[0], center[1])
    return haversine_km(lat, lon, c_lat, c_lon) <= radius_km


def identify_campus_gate(query: str) -> Optional[CampusGateInfo]:
    """Match a known campus or hostel gate query against the local campus gate registry."""
    normalized = " ".join(query.strip().lower().split())
    if not normalized:
        return None
    for gate in CAMPUS_GATES:
        if normalized == gate.canonical_name.lower() or normalized in gate.aliases:
            return gate
    for gate in CAMPUS_GATES:
        if any(alias in normalized for alias in gate.aliases):
            return gate
    return None


def match_pickup_and_dropoff(
    pickup_a: Sequence[float],
    drop_a: Sequence[float],
    pickup_b: Sequence[float],
    drop_b: Sequence[float],
    max_pickup_km: float = 0.35,
    max_drop_km: float = 0.50,
) -> bool:
    """Check spatial compatibility of two pickup/dropoff coordinate pairs."""
    p_dist = haversine_km(pickup_a[0], pickup_a[1], pickup_b[0], pickup_b[1])
    d_dist = haversine_km(drop_a[0], drop_a[1], drop_b[0], drop_b[1])
    return p_dist <= max_pickup_km and d_dist <= max_drop_km


def cluster_points_by_proximity(
    items: Sequence[T],
    coord_getter: Callable[[T], Sequence[float]],
    radius_km: float = 0.50,
) -> list[list[T]]:
    """Group items into spatial clusters within radius_km for future hostel-gate pooling."""
    clusters: list[list[T]] = []
    anchors: list[Sequence[float]] = []

    for item in items:
        coord = coord_getter(item)
        placed = False
        for idx, anchor in enumerate(anchors):
            if haversine_km(coord[0], coord[1], anchor[0], anchor[1]) <= radius_km:
                clusters[idx].append(item)
                placed = True
                break
        if not placed:
            anchors.append(coord)
            clusters.append([item])
    return clusters
