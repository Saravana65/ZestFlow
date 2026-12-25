"""Modular Road-Network Graph Architecture (ZestFlow 3.0 Phase 3).

Extends DirectedWeightedGraph semantics with road categories, one-way flags,
parallel edge support, bounding-box queries, coordinate-to-node snapping,
deterministic Hyderabad campus neighborhood fixtures, and reproducible synthetic
road-like graph generation for benchmarking.
"""
from __future__ import annotations

import math
import random
from dataclasses import dataclass, field
from typing import Optional, Sequence

from core.geography import haversine_km, validate_lat_lon
from core.graph import DirectedWeightedGraph, GraphEdge, GraphNode

ROAD_SPEED_KMH: dict[str, float] = {
    "motorway": 55.0,
    "primary": 40.0,
    "secondary": 30.0,
    "residential": 22.0,
    "campus_lane": 16.0,
}


@dataclass
class RoadEdgeMeta:
    road_category: str = "secondary"
    one_way: bool = True
    speed_limit_kmh: float = 30.0


class RoadNetworkGraph(DirectedWeightedGraph):
    """Directed weighted road-network graph with spatial metadata & snapping."""

    def __init__(
        self,
        graph_version: str = "campus-hyderabad-v1",
        graph_type: str = "road_network",
    ) -> None:
        super().__init__(graph_type=graph_type, street_rerouting_supported=True)
        self.graph_version = graph_version
        self.edge_meta: dict[str, RoadEdgeMeta] = {}

    def add_road_edge(
        self,
        from_node: str,
        to_node: str,
        distance_meters: float,
        *,
        road_category: str = "secondary",
        speed_kmh: Optional[float] = None,
        one_way: bool = True,
        traffic_multiplier: float = 1.0,
        available: bool = True,
        road_name: str = "",
        edge_id: Optional[str] = None,
        geometry_coords: Optional[Sequence[Sequence[float]]] = None,
    ) -> list[GraphEdge]:
        if not math.isfinite(distance_meters) or distance_meters < 0.0:
            raise ValueError(f"Invalid distance_meters: {distance_meters!r}")
        if not math.isfinite(traffic_multiplier) or traffic_multiplier < 1.0:
            raise ValueError(f"Invalid traffic_multiplier: {traffic_multiplier!r}")
        eff_speed = speed_kmh if speed_kmh is not None else ROAD_SPEED_KMH.get(road_category, 30.0)
        if not math.isfinite(eff_speed) or eff_speed <= 0.0:
            raise ValueError(f"Invalid speed_kmh: {eff_speed!r}")
        base_duration_s = (distance_meters / 1000.0) / eff_speed * 3600.0

        created: list[GraphEdge] = []
        fwd_id = edge_id or f"{from_node}->{to_node}#{len(self.adj.get(from_node, []))}"
        e_fwd = self.add_edge(
            from_node=from_node,
            to_node=to_node,
            distance_meters=distance_meters,
            base_duration_seconds=base_duration_s,
            traffic_multiplier=traffic_multiplier,
            available=available,
            geometry_coords=geometry_coords,
            road_name=road_name,
            edge_id=fwd_id,
        )
        self.edge_meta[e_fwd.edge_id] = RoadEdgeMeta(
            road_category=road_category, one_way=one_way, speed_limit_kmh=eff_speed
        )
        created.append(e_fwd)

        if not one_way:
            rev_id = f"{fwd_id}_rev"
            rev_geom = list(reversed(geometry_coords)) if geometry_coords is not None else None
            e_rev = self.add_edge(
                from_node=to_node,
                to_node=from_node,
                distance_meters=distance_meters,
                base_duration_seconds=base_duration_s,
                traffic_multiplier=traffic_multiplier,
                available=available,
                geometry_coords=rev_geom,
                road_name=road_name,
                edge_id=rev_id,
            )
            self.edge_meta[e_rev.edge_id] = RoadEdgeMeta(
                road_category=road_category, one_way=False, speed_limit_kmh=eff_speed
            )
            created.append(e_rev)

        return created

    def edge_count(self) -> int:
        return sum(len(edges) for edges in self.adj.values())

    def set_edge_availability(self, edge_id: str, available: bool) -> bool:
        updated = False
        for edges in self.adj.values():
            for e in edges:
                if e.edge_id == edge_id:
                    e.available = available
                    updated = True
        return updated

    def set_edge_traffic_multiplier(self, edge_id: str, traffic_multiplier: float) -> bool:
        if not math.isfinite(traffic_multiplier) or traffic_multiplier < 1.0:
            raise ValueError(f"Invalid traffic_multiplier: {traffic_multiplier!r}")
        updated = False
        for edges in self.adj.values():
            for e in edges:
                if e.edge_id == edge_id:
                    e.traffic_multiplier = float(traffic_multiplier)
                    updated = True
        return updated

    def bounding_box(self) -> Optional[dict[str, float]]:
        if not self.nodes:
            return None
        lats = [n.lat for n in self.nodes.values()]
        lons = [n.lon for n in self.nodes.values()]
        return {
            "min_lat": min(lats),
            "max_lat": max(lats),
            "min_lon": min(lons),
            "max_lon": max(lons),
        }

    def snap_coordinate(self, lat: float, lon: float) -> tuple[GraphNode, float]:
        """Return (nearest_node, straight_line_distance_meters)."""
        v_lat, v_lon = validate_lat_lon(lat, lon)
        if not self.nodes:
            raise ValueError("Cannot snap coordinate to an empty graph")
        best_node: Optional[GraphNode] = None
        best_dist_m = float("inf")
        for node in self.nodes.values():
            d_m = haversine_km(v_lat, v_lon, node.lat, node.lon) * 1000.0
            if d_m < best_dist_m:
                best_dist_m = d_m
                best_node = node
        assert best_node is not None
        return best_node, round(best_dist_m, 3)

    def connected_components_count(self) -> int:
        """Count weakly connected components in the directed graph."""
        visited: set[str] = set()
        components = 0
        for nid in self.nodes:
            if nid in visited:
                continue
            components += 1
            stack = [nid]
            visited.add(nid)
            while stack:
                cur = stack.pop()
                for e in self.adj.get(cur, ()):
                    if e.to_node not in visited:
                        visited.add(e.to_node)
                        stack.append(e.to_node)
                for e in self.reverse_adj.get(cur, ()):
                    if e.from_node not in visited:
                        visited.add(e.from_node)
                        stack.append(e.from_node)
        return components


def build_hyderabad_campus_road_network() -> RoadNetworkGraph:
    """Deterministic campus/neighborhood road-network fixture for Keesara–Sainikpuri–ECIL.

    Explicitly labeled as a deterministic road-network fixture for offline testing
    and routing comparison (not live OSM/OSRM road telemetry).
    """
    g = RoadNetworkGraph(graph_version="hyderabad-campus-fixture-v1")
    nodes = [
        ("n_mehfil", 17.5165, 78.6272, "restaurant", "Mehfil Biryani (Keesara)"),
        ("n_creamstone", 17.5080, 78.6180, "restaurant", "Cream Stone (Sainikpuri)"),
        ("n_pistahouse", 17.5120, 78.6215, "restaurant", "Pista House"),
        ("n_shahghouse", 17.5200, 78.6230, "restaurant", "Shah Ghouse"),
        ("n_paradise", 17.5055, 78.6120, "restaurant", "Paradise Bakery"),
        ("n_junction_a", 17.5150, 78.6250, "junction", "Keesara X-Road"),
        ("n_junction_b", 17.5180, 78.6290, "junction", "Campus Main Junction"),
        ("n_junction_c", 17.5110, 78.6245, "junction", "Sainikpuri Link"),
        ("n_junction_d", 17.5220, 78.6320, "junction", "North Academic Circle"),
        ("n_gate_1", 17.5205, 78.6302, "campus_gate", "Hostel Gate 1"),
        ("n_gate_2", 17.5230, 78.6338, "campus_gate", "Hostel Gate 2"),
        ("n_academic", 17.5250, 78.6360, "campus_gate", "Academic Block Gate"),
        ("n_girls_hostel", 17.5190, 78.6345, "campus_gate", "Girls Hostel Gate"),
    ]
    for nid, lat, lon, kind, label in nodes:
        g.add_node(nid, lat, lon, kind=kind, label=label)

    links = [
        ("n_mehfil", "n_junction_a", "primary", False, "Keesara Main Rd"),
        ("n_junction_a", "n_junction_b", "primary", False, "Campus Approach Rd"),
        ("n_junction_b", "n_gate_1", "campus_lane", False, "Hostel Link 1"),
        ("n_gate_1", "n_junction_d", "campus_lane", False, "Ring Rd East"),
        ("n_junction_d", "n_gate_2", "campus_lane", False, "Hostel Link 2"),
        ("n_gate_2", "n_academic", "campus_lane", False, "Academic Ave"),
        ("n_junction_b", "n_girls_hostel", "campus_lane", False, "South Hostel Rd"),
        ("n_girls_hostel", "n_gate_2", "campus_lane", True, "One-Way Hostel Loop"),
        ("n_creamstone", "n_pistahouse", "secondary", False, "Sainikpuri High St"),
        ("n_pistahouse", "n_junction_c", "secondary", False, "Link Rd"),
        ("n_junction_c", "n_junction_a", "secondary", False, "Connector Rd"),
        ("n_paradise", "n_creamstone", "primary", False, "ECIL-Sainikpuri Rd"),
        ("n_shahghouse", "n_junction_b", "secondary", False, "North Feeder Rd"),
        ("n_shahghouse", "n_junction_d", "secondary", True, "One-Way Bypass"),
    ]
    for u, v, cat, one_way, name in links:
        nu, nv = g.nodes[u], g.nodes[v]
        dist_m = round(max(50.0, haversine_km(nu.lat, nu.lon, nv.lat, nv.lon) * 1000.0 * 1.18), 2)
        g.add_road_edge(u, v, dist_m, road_category=cat, one_way=one_way, road_name=name)
    return g


def generate_synthetic_road_graph(
    num_nodes: int,
    *,
    seed: int = 42,
    base_lat: float = 17.50,
    base_lon: float = 78.60,
    step_deg: float = 0.0022,
) -> RoadNetworkGraph:
    """Generate a deterministic planar road-like grid graph with ~num_nodes vertices."""
    if num_nodes < 4:
        raise ValueError("num_nodes must be >= 4")
    cols = max(2, int(math.isqrt(num_nodes)))
    rows = max(2, math.ceil(num_nodes / cols))
    rng = random.Random(seed)
    g = RoadNetworkGraph(graph_version=f"synthetic-grid-{num_nodes}-seed{seed}")

    created_ids: list[list[str]] = []
    count = 0
    for r in range(rows):
        row_ids: list[str] = []
        for c in range(cols):
            if count >= num_nodes:
                break
            nid = f"n_{r}_{c}"
            lat = base_lat + r * step_deg + rng.uniform(-0.00015, 0.00015)
            lon = base_lon + c * step_deg + rng.uniform(-0.00015, 0.00015)
            g.add_node(nid, lat, lon, kind="intersection")
            row_ids.append(nid)
            count += 1
        if row_ids:
            created_ids.append(row_ids)

    cats = ("primary", "secondary", "residential")
    for r, row_ids in enumerate(created_ids):
        for c, u in enumerate(row_ids):
            if c + 1 < len(row_ids):
                v = row_ids[c + 1]
                nu, nv = g.nodes[u], g.nodes[v]
                d = max(30.0, haversine_km(nu.lat, nu.lon, nv.lat, nv.lon) * 1000.0)
                g.add_road_edge(
                    u, v, d,
                    road_category=cats[(r + c) % 3],
                    one_way=False,
                    traffic_multiplier=1.0 + (0.2 if (r + c) % 7 == 0 else 0.0),
                )
            if r + 1 < len(created_ids) and c < len(created_ids[r + 1]):
                v = created_ids[r + 1][c]
                nu, nv = g.nodes[u], g.nodes[v]
                d = max(30.0, haversine_km(nu.lat, nu.lon, nv.lat, nv.lon) * 1000.0)
                g.add_road_edge(
                    u, v, d,
                    road_category=cats[(r + c + 1) % 3],
                    one_way=False,
                    traffic_multiplier=1.0 + (0.3 if (r * c) % 11 == 0 else 0.0),
                )
    return g
