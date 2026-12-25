"""Geographic DBSCAN Clustering for ZestFlow 3.0 Phase 5.

Uses Haversine geodesic distance (km) on validated WGS84 coordinates — never
raw Euclidean distance on lat/lon degrees. Produces candidate geographic
clusters plus explicit noise order IDs (eligible for individual delivery).
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import Literal, Sequence

from core.geography import haversine_km, validate_lat_lon

ClusterMode = Literal["pickup", "delivery", "corridor"]


@dataclass(frozen=True)
class ClusterableOrder:
    order_id: str
    pickup_lat: float
    pickup_lon: float
    delivery_lat: float
    delivery_lon: float

    def __post_init__(self) -> None:
        validate_lat_lon(self.pickup_lat, self.pickup_lon)
        validate_lat_lon(self.delivery_lat, self.delivery_lon)


@dataclass
class DBSCANCluster:
    cluster_id: int
    order_ids: list[str]
    centroid_pickup_lat: float
    centroid_pickup_lon: float
    centroid_delivery_lat: float
    centroid_delivery_lon: float
    is_candidate_only: bool = True


@dataclass
class DBSCANResult:
    mode: ClusterMode
    eps_km: float
    min_samples: int
    clusters: list[DBSCANCluster] = field(default_factory=list)
    noise_order_ids: list[str] = field(default_factory=list)


def _order_distance_km(a: ClusterableOrder, b: ClusterableOrder, mode: ClusterMode) -> float:
    if mode == "pickup":
        return haversine_km(a.pickup_lat, a.pickup_lon, b.pickup_lat, b.pickup_lon)
    if mode == "delivery":
        return haversine_km(a.delivery_lat, a.delivery_lon, b.delivery_lat, b.delivery_lon)
    # corridor: symmetric average of pickup proximity and delivery proximity
    return 0.5 * (
        haversine_km(a.pickup_lat, a.pickup_lon, b.pickup_lat, b.pickup_lon)
        + haversine_km(a.delivery_lat, a.delivery_lon, b.delivery_lat, b.delivery_lon)
    )


def dbscan_cluster_orders(
    orders: Sequence[ClusterableOrder],
    *,
    eps_km: float = 0.8,
    min_samples: int = 2,
    mode: ClusterMode = "corridor",
) -> DBSCANResult:
    """Deterministic Haversine-metric DBSCAN over delivery orders."""
    if not math.isfinite(eps_km) or eps_km <= 0.0:
        raise ValueError(f"eps_km must be finite and positive, got {eps_km!r}")
    if min_samples < 1:
        raise ValueError(f"min_samples must be >= 1, got {min_samples!r}")

    n = len(orders)
    if n == 0:
        return DBSCANResult(mode=mode, eps_km=eps_km, min_samples=min_samples)

    # Precompute neighbor lists deterministically
    neighbors: list[list[int]] = []
    for i in range(n):
        nbrs = [j for j in range(n) if _order_distance_km(orders[i], orders[j], mode) <= eps_km + 1e-12]
        neighbors.append(nbrs)

    labels = [0] * n  # 0 = unvisited, -1 = noise, >0 = cluster_id
    cluster_id = 0

    for i in range(n):
        if labels[i] != 0:
            continue
        if len(neighbors[i]) < min_samples:
            labels[i] = -1
            continue
        cluster_id += 1
        labels[i] = cluster_id
        queue = list(neighbors[i])
        q_idx = 0
        while q_idx < len(queue):
            q = queue[q_idx]
            q_idx += 1
            if labels[q] == -1:
                labels[q] = cluster_id
            elif labels[q] == 0:
                labels[q] = cluster_id
                if len(neighbors[q]) >= min_samples:
                    for nxt in neighbors[q]:
                        if nxt not in queue:
                            queue.append(nxt)

    grouped: dict[int, list[ClusterableOrder]] = {}
    noise: list[str] = []
    for idx, lbl in enumerate(labels):
        if lbl == -1:
            noise.append(orders[idx].order_id)
        else:
            grouped.setdefault(lbl, []).append(orders[idx])

    clusters: list[DBSCANCluster] = []
    for cid in sorted(grouped):
        grp = grouped[cid]
        k = len(grp)
        clusters.append(
            DBSCANCluster(
                cluster_id=cid,
                order_ids=[o.order_id for o in grp],
                centroid_pickup_lat=round(sum(o.pickup_lat for o in grp) / k, 6),
                centroid_pickup_lon=round(sum(o.pickup_lon for o in grp) / k, 6),
                centroid_delivery_lat=round(sum(o.delivery_lat for o in grp) / k, 6),
                centroid_delivery_lon=round(sum(o.delivery_lon for o in grp) / k, 6),
                is_candidate_only=True,
            )
        )

    return DBSCANResult(
        mode=mode,
        eps_km=eps_km,
        min_samples=min_samples,
        clusters=clusters,
        noise_order_ids=noise,
    )
