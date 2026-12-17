from __future__ import annotations

from dataclasses import dataclass, field
from typing import Optional, Sequence

from core.geography import validate_lat_lon


@dataclass(frozen=True)
class GraphNode:
    node_id: str
    lat: float
    lon: float
    kind: str = "waypoint"
    label: str = ""


@dataclass
class GraphEdge:
    edge_id: str
    from_node: str
    to_node: str
    distance_meters: float
    base_duration_seconds: float
    traffic_multiplier: float = 1.0
    available: bool = True
    geometry_coords: list[list[float]] = field(default_factory=list)
    segment_distances_m: list[float] = field(default_factory=list)
    segment_durations_s: list[float] = field(default_factory=list)
    road_name: str = ""

    def __post_init__(self) -> None:
        if self.distance_meters < 0.0:
            raise ValueError(f"Edge {self.edge_id} distance_meters cannot be negative")
        if self.base_duration_seconds < 0.0:
            raise ValueError(f"Edge {self.edge_id} base_duration_seconds cannot be negative")
        if self.traffic_multiplier < 1.0:
            raise ValueError(f"Edge {self.edge_id} traffic_multiplier must be >= 1.0")

    @property
    def current_duration_seconds(self) -> float:
        return self.base_duration_seconds * self.traffic_multiplier

    @property
    def current_duration_minutes(self) -> float:
        return self.current_duration_seconds / 60.0


class DirectedWeightedGraph:
    """Weighted directed graph supporting dynamic traffic multipliers, blocking, and path stitching."""

    def __init__(self, graph_type: str = "logistics_stop_graph", street_rerouting_supported: bool = False) -> None:
        self.graph_type = graph_type
        self.street_rerouting_supported = street_rerouting_supported
        self.nodes: dict[str, GraphNode] = {}
        self.adj: dict[str, list[GraphEdge]] = {}
        self.reverse_adj: dict[str, list[GraphEdge]] = {}

    def add_node(
        self,
        node_id: str,
        lat: float,
        lon: float,
        kind: str = "waypoint",
        label: str = "",
    ) -> GraphNode:
        if not node_id or not node_id.strip():
            raise ValueError("node_id must be a non-empty string")
        v_lat, v_lon = validate_lat_lon(lat, lon)
        node = GraphNode(
            node_id=node_id,
            lat=v_lat,
            lon=v_lon,
            kind=kind,
            label=label or node_id,
        )
        self.nodes[node_id] = node
        self.adj.setdefault(node_id, [])
        self.reverse_adj.setdefault(node_id, [])
        return node

    def remove_node(self, node_id: str) -> None:
        if node_id not in self.nodes:
            raise KeyError(f"Unknown node_id: {node_id}")

        # Remove outgoing edges from reverse_adj of neighbors
        for edge in list(self.adj.get(node_id, [])):
            self.reverse_adj[edge.to_node] = [
                e for e in self.reverse_adj.get(edge.to_node, []) if e.edge_id != edge.edge_id
            ]
        # Remove incoming edges from adj of predecessors
        for edge in list(self.reverse_adj.get(node_id, [])):
            self.adj[edge.from_node] = [
                e for e in self.adj.get(edge.from_node, []) if e.edge_id != edge.edge_id
            ]

        self.adj.pop(node_id, None)
        self.reverse_adj.pop(node_id, None)
        self.nodes.pop(node_id, None)

    def add_edge(
        self,
        from_node: str,
        to_node: str,
        distance_meters: float,
        base_duration_seconds: float,
        traffic_multiplier: float = 1.0,
        available: bool = True,
        geometry_coords: Optional[Sequence[Sequence[float]]] = None,
        segment_distances_m: Optional[Sequence[float]] = None,
        segment_durations_s: Optional[Sequence[float]] = None,
        road_name: str = "",
        edge_id: Optional[str] = None,
    ) -> GraphEdge:
        if from_node not in self.nodes:
            raise KeyError(f"Unknown from_node: {from_node}")
        if to_node not in self.nodes:
            raise KeyError(f"Unknown to_node: {to_node}")

        eid = edge_id or f"{from_node}->{to_node}"
        if geometry_coords is not None:
            if len(geometry_coords) < 2:
                raise ValueError("Edge geometry_coords must have at least 2 points")
            geom = [list(validate_lat_lon(pt[0], pt[1])) for pt in geometry_coords]
        else:
            src, dst = self.nodes[from_node], self.nodes[to_node]
            geom = [[src.lat, src.lon], [dst.lat, dst.lon]]

        expected_segs = len(geom) - 1
        if segment_distances_m is not None and len(segment_distances_m) == expected_segs:
            seg_d = [float(d) for d in segment_distances_m]
        else:
            seg_d = [round(float(distance_meters) / expected_segs, 3)] * expected_segs

        if segment_durations_s is not None and len(segment_durations_s) == expected_segs:
            seg_t = [float(t) for t in segment_durations_s]
        else:
            seg_t = [round(float(base_duration_seconds) / expected_segs, 3)] * expected_segs

        edge = GraphEdge(
            edge_id=eid,
            from_node=from_node,
            to_node=to_node,
            distance_meters=float(distance_meters),
            base_duration_seconds=float(base_duration_seconds),
            traffic_multiplier=float(traffic_multiplier),
            available=available,
            geometry_coords=geom,
            segment_distances_m=seg_d,
            segment_durations_s=seg_t,
            road_name=road_name,
        )

        # Replace existing edge with same edge_id if present
        self.adj[from_node] = [e for e in self.adj[from_node] if e.edge_id != eid]
        self.reverse_adj[to_node] = [e for e in self.reverse_adj[to_node] if e.edge_id != eid]
        self.adj[from_node].append(edge)
        self.reverse_adj[to_node].append(edge)
        return edge

    def _find_edge(
        self, from_node: str, to_node: str, edge_id: Optional[str] = None
    ) -> GraphEdge:
        for edge in self.adj.get(from_node, []):
            if edge.to_node == to_node and (edge_id is None or edge.edge_id == edge_id):
                return edge
        raise KeyError(f"Edge not found: {from_node} -> {to_node} (edge_id={edge_id})")

    def remove_edge(self, from_node: str, to_node: str, edge_id: Optional[str] = None) -> None:
        edge = self._find_edge(from_node, to_node, edge_id)
        self.adj[from_node] = [e for e in self.adj[from_node] if e.edge_id != edge.edge_id]
        self.reverse_adj[to_node] = [
            e for e in self.reverse_adj[to_node] if e.edge_id != edge.edge_id
        ]

    def update_edge_weight(
        self,
        from_node: str,
        to_node: str,
        traffic_multiplier: Optional[float] = None,
        base_duration_seconds: Optional[float] = None,
        distance_meters: Optional[float] = None,
        edge_id: Optional[str] = None,
    ) -> GraphEdge:
        edge = self._find_edge(from_node, to_node, edge_id)
        if traffic_multiplier is not None:
            if traffic_multiplier < 1.0:
                raise ValueError("traffic_multiplier must be >= 1.0")
            edge.traffic_multiplier = float(traffic_multiplier)
        if base_duration_seconds is not None:
            if base_duration_seconds < 0.0:
                raise ValueError("base_duration_seconds cannot be negative")
            edge.base_duration_seconds = float(base_duration_seconds)
            if len(edge.segment_durations_s) == 1:
                edge.segment_durations_s = [float(base_duration_seconds)]
        if distance_meters is not None:
            if distance_meters < 0.0:
                raise ValueError("distance_meters cannot be negative")
            edge.distance_meters = float(distance_meters)
            if len(edge.segment_distances_m) == 1:
                edge.segment_distances_m = [float(distance_meters)]
        return edge

    def block_edge(self, from_node: str, to_node: str, edge_id: Optional[str] = None) -> GraphEdge:
        edge = self._find_edge(from_node, to_node, edge_id)
        edge.available = False
        return edge

    def unblock_edge(self, from_node: str, to_node: str, edge_id: Optional[str] = None) -> GraphEdge:
        edge = self._find_edge(from_node, to_node, edge_id)
        edge.available = True
        return edge

    def get_neighbors(self, node_id: str, include_blocked: bool = False) -> list[GraphEdge]:
        if node_id not in self.nodes:
            raise KeyError(f"Unknown node_id: {node_id}")
        edges = self.adj.get(node_id, [])
        if include_blocked:
            return list(edges)
        return [edge for edge in edges if edge.available]

    @staticmethod
    def reconstruct_path(
        came_from: dict[str, tuple[str, GraphEdge]],
        start_id: str,
        goal_id: str,
    ) -> tuple[list[str], list[GraphEdge]]:
        if start_id == goal_id:
            return [start_id], []
        if goal_id not in came_from:
            return [], []

        nodes_rev = [goal_id]
        edges_rev: list[GraphEdge] = []
        cursor = goal_id
        while cursor != start_id:
            prev_id, edge = came_from[cursor]
            edges_rev.append(edge)
            nodes_rev.append(prev_id)
            cursor = prev_id

        nodes_rev.reverse()
        edges_rev.reverse()
        return nodes_rev, edges_rev

    @staticmethod
    def stitch_edge_geometry(
        edges: Sequence[GraphEdge],
    ) -> tuple[list[list[float]], list[float], list[float], list[float]]:
        """
        Convert a sequence of directed GraphEdges into a contiguous [lat, lon] route
        with aligned segment distances (m), base durations (s), and traffic multipliers.
        """
        if not edges:
            return [], [], [], []

        route_coords: list[list[float]] = []
        seg_distances: list[float] = []
        seg_durations: list[float] = []
        seg_multipliers: list[float] = []

        for edge in edges:
            geom = edge.geometry_coords
            if len(geom) < 2:
                continue
            if not route_coords:
                route_coords.extend(list(pt) for pt in geom)
            else:
                first = geom[0]
                last = route_coords[-1]
                if abs(first[0] - last[0]) < 1e-6 and abs(first[1] - last[1]) < 1e-6:
                    route_coords.extend(list(pt) for pt in geom[1:])
                else:
                    # Bridge gap cleanly if endpoints differ slightly
                    route_coords.extend(list(pt) for pt in geom)
                    seg_distances.append(0.0)
                    seg_durations.append(0.0)
                    seg_multipliers.append(1.0)

            seg_distances.extend(edge.segment_distances_m)
            seg_durations.extend(edge.segment_durations_s)
            seg_multipliers.extend([edge.traffic_multiplier] * len(edge.segment_distances_m))

        return route_coords, seg_distances, seg_durations, seg_multipliers
