from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Optional, Sequence

from agents.routing_provider import OSRMRouteResult, OSRMRoutingProvider
from core.geography import haversine_km
from core.graph import DirectedWeightedGraph


@dataclass(frozen=True)
class StopSpec:
    node_id: str
    lat: float
    lon: float
    kind: str = "stop"
    label: str = ""


# Highway class default speed assumptions (km/h) used ONLY when parsing real OSM extracts
OSM_HIGHWAY_SPEED_KMH: dict[str, float] = {
    "motorway": 70.0,
    "trunk": 60.0,
    "primary": 45.0,
    "secondary": 38.0,
    "tertiary": 32.0,
    "residential": 22.0,
    "service": 15.0,
    "unclassified": 25.0,
}


class GraphBuilder:
    """
    Builds two clearly separated directed weighted graph representations:
    1. Logistics Stop Graph (OSRM travel-time & distance matrices between delivery stops).
    2. Road-Network Graph (parsed from permitted OpenStreetMap JSON road extracts).
    """

    def __init__(self, routing_provider: Optional[OSRMRoutingProvider] = None) -> None:
        self.routing_provider = routing_provider

    async def build_logistics_stop_graph(
        self,
        stops: Sequence[StopSpec],
        fetch_edge_polylines: bool = False,
    ) -> DirectedWeightedGraph:
        """
        Build a Logistics Stop Graph using OSRM Table API matrices.
        Unreachable matrix entries (None) are omitted; no straight-line edges are fabricated.
        """
        graph = DirectedWeightedGraph(
            graph_type="logistics_stop_graph",
            street_rerouting_supported=len(stops) >= 3,
        )
        if not stops:
            return graph

        for stop in stops:
            graph.add_node(
                node_id=stop.node_id,
                lat=stop.lat,
                lon=stop.lon,
                kind=stop.kind,
                label=stop.label or stop.node_id,
            )

        if len(stops) < 2 or self.routing_provider is None:
            return graph

        coords = [[stop.lat, stop.lon] for stop in stops]
        matrix = await self.routing_provider.get_table_matrix(coords, coords)

        for i, src in enumerate(stops):
            row_durs = matrix.durations_seconds[i] if i < len(matrix.durations_seconds) else []
            row_dists = matrix.distances_meters[i] if i < len(matrix.distances_meters) else []

            for j, dst in enumerate(stops):
                if i == j:
                    continue
                dur_s = row_durs[j] if j < len(row_durs) else None
                dist_m = row_dists[j] if j < len(row_dists) else None
                if dur_s is None or dist_m is None:
                    continue

                geom_coords: Optional[list[list[float]]] = None
                seg_d: Optional[list[float]] = None
                seg_t: Optional[list[float]] = None
                road_name = ""

                if fetch_edge_polylines:
                    route_res = await self.routing_provider.get_route(
                        [[src.lat, src.lon], [dst.lat, dst.lon]]
                    )
                    geom_coords = route_res.route_coords
                    seg_d = route_res.segment_distances_m
                    seg_t = route_res.segment_durations_s
                    dist_m = route_res.distance_meters
                    dur_s = route_res.duration_seconds
                    road_name = route_res.road_names[0] if route_res.road_names else ""

                graph.add_edge(
                    from_node=src.node_id,
                    to_node=dst.node_id,
                    distance_meters=float(dist_m),
                    base_duration_seconds=float(dur_s),
                    geometry_coords=geom_coords,
                    segment_distances_m=seg_d,
                    segment_durations_s=seg_t,
                    road_name=road_name,
                )

        return graph

    @staticmethod
    def build_route_corridor_graph(
        route_coords: Sequence[Sequence[float]],
        segment_distances_m: Sequence[float],
        segment_durations_s: Sequence[float],
        segment_traffic_multipliers: Optional[Sequence[float]] = None,
        start_id: str = "START",
        goal_id: str = "GOAL",
    ) -> tuple[DirectedWeightedGraph, list[str]]:
        """
        Represent an active OSRM corridor polyline as a directed graph of segments.
        Explicitly sets street_rerouting_supported=False (a single OSRM polyline is not a road network).
        """
        graph = DirectedWeightedGraph(
            graph_type="logistics_stop_graph",
            street_rerouting_supported=False,
        )
        if len(route_coords) < 2:
            return graph, []

        node_ids: list[str] = []
        for idx, pt in enumerate(route_coords):
            if idx == 0:
                nid = start_id
                kind = "restaurant"
            elif idx == len(route_coords) - 1:
                nid = goal_id
                kind = "gate"
            else:
                nid = f"WP_{idx}"
                kind = "waypoint"
            node_ids.append(nid)
            graph.add_node(nid, pt[0], pt[1], kind=kind)

        for idx in range(len(route_coords) - 1):
            mult = (
                float(segment_traffic_multipliers[idx])
                if segment_traffic_multipliers and idx < len(segment_traffic_multipliers)
                else 1.0
            )
            graph.add_edge(
                from_node=node_ids[idx],
                to_node=node_ids[idx + 1],
                distance_meters=float(segment_distances_m[idx]),
                base_duration_seconds=float(segment_durations_s[idx]),
                traffic_multiplier=max(1.0, mult),
                geometry_coords=[route_coords[idx], route_coords[idx + 1]],
                segment_distances_m=[float(segment_distances_m[idx])],
                segment_durations_s=[float(segment_durations_s[idx])],
            )

        return graph, node_ids

    @staticmethod
    def build_road_network_from_osm_json(
        osm_payload: dict[str, Any],
    ) -> DirectedWeightedGraph:
        """
        Build a genuine directed road-network graph from a permitted OpenStreetMap JSON extract
        (Overpass / OSM elements list containing 'node' and 'way' items).
        Preserves real intersection connectivity, one-way roads, and alternative paths.
        """
        graph = DirectedWeightedGraph(
            graph_type="road_network_graph",
            street_rerouting_supported=True,
        )
        elements = osm_payload.get("elements", [])
        raw_nodes: dict[int, tuple[float, float]] = {}
        ways: list[dict[str, Any]] = []

        for elem in elements:
            etype = elem.get("type")
            if etype == "node" and "id" in elem and "lat" in elem and "lon" in elem:
                raw_nodes[int(elem["id"])] = (float(elem["lat"]), float(elem["lon"]))
            elif etype == "way" and "nodes" in elem:
                tags = elem.get("tags") or {}
                if "highway" in tags:
                    ways.append(elem)

        used_node_ids: set[int] = set()
        for way in ways:
            for nid in way["nodes"]:
                if int(nid) in raw_nodes:
                    used_node_ids.add(int(nid))

        for nid in used_node_ids:
            lat, lon = raw_nodes[nid]
            graph.add_node(f"osm_{nid}", lat=lat, lon=lon, kind="intersection")

        for way in ways:
            way_id = way.get("id", "unknown")
            tags = way.get("tags") or {}
            highway = str(tags.get("highway", "unclassified")).lower()
            speed_kmh = OSM_HIGHWAY_SPEED_KMH.get(highway, 25.0)

            maxspeed_parts = str(tags.get("maxspeed", "")).split()
            if maxspeed_parts and maxspeed_parts[0].isdigit() and int(maxspeed_parts[0]) > 0:
                speed_kmh = float(maxspeed_parts[0])

            oneway = str(tags.get("oneway", "")).lower()
            junction = str(tags.get("junction", "")).lower()
            is_oneway_forward = oneway in ("yes", "1", "true") or junction == "roundabout"
            is_oneway_reverse = oneway == "-1"
            road_name = str(tags.get("name", ""))

            node_seq = [int(n) for n in way["nodes"] if int(n) in raw_nodes]
            for idx in range(len(node_seq) - 1):
                u_id, v_id = node_seq[idx], node_seq[idx + 1]
                u_lat, u_lon = raw_nodes[u_id]
                v_lat, v_lon = raw_nodes[v_id]
                dist_m = round(haversine_km(u_lat, u_lon, v_lat, v_lon) * 1000.0, 2)
                dur_s = round(dist_m / (speed_kmh / 3.6), 2) if speed_kmh > 0 else 0.0

                u_key = f"osm_{u_id}"
                v_key = f"osm_{v_id}"
                if not is_oneway_reverse:
                    graph.add_edge(
                        from_node=u_key,
                        to_node=v_key,
                        distance_meters=dist_m,
                        base_duration_seconds=dur_s,
                        road_name=road_name,
                        edge_id=f"way_{way_id}_{idx}_fwd",
                    )
                if not is_oneway_forward:
                    graph.add_edge(
                        from_node=v_key,
                        to_node=u_key,
                        distance_meters=dist_m,
                        base_duration_seconds=dur_s,
                        road_name=road_name,
                        edge_id=f"way_{way_id}_{idx}_rev",
                    )

        return graph

    @staticmethod
    async def realize_path_geometry(
        graph: DirectedWeightedGraph,
        edges: Sequence,
        routing_provider: Optional[OSRMRoutingProvider],
    ) -> tuple[list[list[float]], list[float], list[float], list[float]]:
        """
        Ensure every edge along a selected Logistics Stop Graph path has road geometry,
        fetching OSRM polylines on demand if an edge was built from matrix weights only.
        """
        if routing_provider is not None:
            for edge in edges:
                if len(edge.geometry_coords) == 2 and graph.graph_type == "logistics_stop_graph":
                    src = graph.nodes[edge.from_node]
                    dst = graph.nodes[edge.to_node]
                    route_res: OSRMRouteResult = await routing_provider.get_route(
                        [[src.lat, src.lon], [dst.lat, dst.lon]]
                    )
                    edge.geometry_coords = route_res.route_coords
                    edge.segment_distances_m = route_res.segment_distances_m
                    edge.segment_durations_s = route_res.segment_durations_s
                    edge.distance_meters = route_res.distance_meters
                    edge.base_duration_seconds = route_res.duration_seconds
        return graph.stitch_edge_geometry(edges)
