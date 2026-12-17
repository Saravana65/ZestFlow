from __future__ import annotations

from dataclasses import dataclass
from typing import Optional, Sequence

from core.geography import (
    CAMPUS_CENTER,
    DEFAULT_CAMPUS_RADIUS_KM,
    cluster_points_by_proximity,
    haversine_km,
    identify_campus_gate,
    is_within_campus_radius,
)


@dataclass(frozen=True)
class ClusteringConfig:
    campus_zone_radius_km: float = DEFAULT_CAMPUS_RADIUS_KM
    gate_cluster_radius_km: float = 0.60
    restaurant_cluster_radius_km: float = 0.60


@dataclass(frozen=True)
class ClusterOrderPoint:
    order_id: str
    restaurant: str
    location: str
    restaurant_coords: list[float]
    drop_coords: list[float]


@dataclass(frozen=True)
class GeoCluster:
    cluster_id: str
    cluster_type: str  # "hostel_gate" | "restaurant" | "campus_zone"
    center_lat: float
    center_lon: float
    label: str
    order_ids: list[str]


def _centroid(points: Sequence[Sequence[float]]) -> tuple[float, float]:
    lat = sum(p[0] for p in points) / len(points)
    lon = sum(p[1] for p in points) / len(points)
    return round(lat, 6), round(lon, 6)


def filter_campus_zone_orders(
    orders: Sequence[ClusterOrderPoint],
    campus_center: Sequence[float] = CAMPUS_CENTER,
    radius_km: float = DEFAULT_CAMPUS_RADIUS_KM,
) -> list[ClusterOrderPoint]:
    """Return orders whose drop-off coordinates fall within the configured campus delivery zone."""
    return [
        o
        for o in orders
        if is_within_campus_radius(o.drop_coords, center=campus_center, radius_km=radius_km)
    ]


def cluster_orders_by_hostel_gate(
    orders: Sequence[ClusterOrderPoint],
    gate_radius_km: float = 0.60,
) -> list[GeoCluster]:
    """
    Group orders targeting the same or nearby campus/hostel gates using real geocoded drop_coords.
    Note: Clusters identify geographic candidates only; route & freshness checks still apply.
    """
    if not orders:
        return []
    groups = cluster_points_by_proximity(
        orders, lambda o: o.drop_coords, radius_km=gate_radius_km
    )
    clusters: list[GeoCluster] = []
    for idx, group in enumerate(groups, start=1):
        c_lat, c_lon = _centroid([o.drop_coords for o in group])
        gate = identify_campus_gate(group[0].location)
        label = gate.canonical_name if gate else group[0].location
        clusters.append(
            GeoCluster(
                cluster_id=f"GATE_CLU_{idx}",
                cluster_type="hostel_gate",
                center_lat=c_lat,
                center_lon=c_lon,
                label=label,
                order_ids=[o.order_id for o in group],
            )
        )
    return clusters


def cluster_orders_by_restaurant_proximity(
    orders: Sequence[ClusterOrderPoint],
    restaurant_radius_km: float = 0.60,
) -> list[GeoCluster]:
    """Group orders originating from the same or nearby restaurants."""
    if not orders:
        return []
    groups = cluster_points_by_proximity(
        orders, lambda o: o.restaurant_coords, radius_km=restaurant_radius_km
    )
    clusters: list[GeoCluster] = []
    for idx, group in enumerate(groups, start=1):
        c_lat, c_lon = _centroid([o.restaurant_coords for o in group])
        clusters.append(
            GeoCluster(
                cluster_id=f"REST_CLU_{idx}",
                cluster_type="restaurant",
                center_lat=c_lat,
                center_lon=c_lon,
                label=group[0].restaurant,
                order_ids=[o.order_id for o in group],
            )
        )
    return clusters


def find_geographic_pool_candidates(
    target_order: ClusterOrderPoint,
    existing_orders: Sequence[ClusterOrderPoint],
    config: Optional[ClusteringConfig] = None,
) -> list[str]:
    """
    Identify candidate order_ids that share a hostel-gate cluster or nearby delivery corridor
    with target_order. Does NOT guarantee freshness or route feasibility.
    """
    cfg = config or ClusteringConfig()
    candidates: list[str] = []
    for other in existing_orders:
        if other.order_id == target_order.order_id:
            continue
        drop_dist = haversine_km(
            target_order.drop_coords[0],
            target_order.drop_coords[1],
            other.drop_coords[0],
            other.drop_coords[1],
        )
        rest_dist = haversine_km(
            target_order.restaurant_coords[0],
            target_order.restaurant_coords[1],
            other.restaurant_coords[0],
            other.restaurant_coords[1],
        )
        # Eligible if drops are in the same/nearby gate cluster AND pickup is within restaurant cluster radius
        if drop_dist <= cfg.gate_cluster_radius_km and rest_dist <= cfg.restaurant_cluster_radius_km:
            candidates.append(other.order_id)
        elif rest_dist <= cfg.restaurant_cluster_radius_km and drop_dist <= 1.5:
            candidates.append(other.order_id)
    return candidates
