"""PostgreSQL/PostGIS repository for persisting & bulk-loading RoadNetworkGraph."""
from __future__ import annotations

import json
from typing import Any, Optional

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from core.road_network import RoadNetworkGraph
from database.spatial_repository import SRID_WGS84, validate_lon_lat


class RoadNetworkRepository:
    """Persists road graphs in PostgreSQL and uses PostGIS for node snapping.

    Graph search algorithms operate on the in-memory bulk-loaded RoadNetworkGraph
    rather than issuing per-edge SQL queries during expansion.
    """

    async def save_graph(
        self,
        session: AsyncSession,
        graph: RoadNetworkGraph,
        *,
        source_name: str = "hyderabad_campus_fixture",
    ) -> None:
        bbox = graph.bounding_box()
        await session.execute(
            text("DELETE FROM road_graphs WHERE graph_version = :gv"),
            {"gv": graph.graph_version},
        )
        await session.execute(
            text(
                """
                INSERT INTO road_graphs (graph_version, source_name, node_count, edge_count, bbox_json)
                VALUES (:gv, :src, :nc, :ec, :bbox)
                """
            ),
            {
                "gv": graph.graph_version,
                "src": source_name,
                "nc": len(graph.nodes),
                "ec": graph.edge_count(),
                "bbox": json.dumps(bbox) if bbox else None,
            },
        )
        if graph.nodes:
            node_rows = [
                {
                    "gv": graph.graph_version,
                    "nid": n.node_id,
                    "lat": n.lat,
                    "lon": n.lon,
                    "kind": n.kind,
                    "label": n.label,
                }
                for n in graph.nodes.values()
            ]
            await session.execute(
                text(
                    """
                    INSERT INTO road_nodes (graph_version, node_id, latitude, longitude, kind, label)
                    VALUES (:gv, :nid, :lat, :lon, :kind, :label)
                    """
                ),
                node_rows,
            )

        edge_rows: list[dict[str, Any]] = []
        for edges in graph.adj.values():
            for e in edges:
                meta = graph.edge_meta.get(e.edge_id)
                edge_rows.append(
                    {
                        "gv": graph.graph_version,
                        "eid": e.edge_id,
                        "fn": e.from_node,
                        "tn": e.to_node,
                        "dm": e.distance_meters,
                        "bds": e.base_duration_seconds,
                        "tm": e.traffic_multiplier,
                        "cat": meta.road_category if meta else "secondary",
                        "ow": meta.one_way if meta else True,
                        "avail": e.available,
                        "rn": e.road_name,
                    }
                )
        if edge_rows:
            await session.execute(
                text(
                    """
                    INSERT INTO road_edges (
                        graph_version, edge_id, from_node, to_node, distance_meters,
                        base_duration_seconds, traffic_multiplier, road_category,
                        one_way, available, road_name
                    ) VALUES (
                        :gv, :eid, :fn, :tn, :dm, :bds, :tm, :cat, :ow, :avail, :rn
                    )
                    """
                ),
                edge_rows,
            )

    async def load_graph(self, session: AsyncSession, graph_version: str) -> Optional[RoadNetworkGraph]:
        hdr = (
            await session.execute(
                text("SELECT graph_version FROM road_graphs WHERE graph_version = :gv"),
                {"gv": graph_version},
            )
        ).first()
        if hdr is None:
            return None

        g = RoadNetworkGraph(graph_version=graph_version)
        node_rows = (
            await session.execute(
                text(
                    "SELECT node_id, latitude, longitude, kind, label "
                    "FROM road_nodes WHERE graph_version = :gv"
                ),
                {"gv": graph_version},
            )
        ).all()
        for nid, lat, lon, kind, label in node_rows:
            g.add_node(nid, lat, lon, kind=kind, label=label)

        edge_rows = (
            await session.execute(
                text(
                    "SELECT edge_id, from_node, to_node, distance_meters, base_duration_seconds, "
                    "traffic_multiplier, road_category, one_way, available, road_name "
                    "FROM road_edges WHERE graph_version = :gv"
                ),
                {"gv": graph_version},
            )
        ).all()
        for eid, fn, tn, dm, bds, tm, cat, ow, avail, rn in edge_rows:
            g.add_edge(
                from_node=fn,
                to_node=tn,
                distance_meters=dm,
                base_duration_seconds=bds,
                traffic_multiplier=tm,
                available=avail,
                road_name=rn,
                edge_id=eid,
            )
            from core.road_network import RoadEdgeMeta
            g.edge_meta[eid] = RoadEdgeMeta(road_category=cat, one_way=ow)
        return g

    async def snap_coordinate_postgis(
        self,
        session: AsyncSession,
        *,
        graph_version: str,
        lat: float,
        lon: float,
    ) -> Optional[dict[str, Any]]:
        v_lon, v_lat = validate_lon_lat(lon, lat)
        row = (
            await session.execute(
                text(
                    f"""
                    SELECT node_id, latitude, longitude, kind, label,
                           ST_Distance(location_geog, ST_SetSRID(ST_MakePoint(:lon, :lat), {SRID_WGS84})::geography) AS snap_distance_meters
                    FROM road_nodes
                    WHERE graph_version = :gv
                    ORDER BY location_geog <-> ST_SetSRID(ST_MakePoint(:lon, :lat), {SRID_WGS84})::geography
                    LIMIT 1
                    """
                ),
                {"gv": graph_version, "lon": v_lon, "lat": v_lat},
            )
        ).mappings().first()
        return dict(row) if row else None
