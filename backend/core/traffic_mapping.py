from __future__ import annotations

import math
from typing import Optional, Sequence

from core.geography import compute_bearing, haversine_km
from core.traffic_engine import TrafficCongestionEngine
from models.environment import (
    TomTomFlowSegment,
    TomTomIncident,
    TrafficSegmentAssessment,
)


def _point_to_segment_distance_m(
    p_lat: float,
    p_lon: float,
    a_lat: float,
    a_lon: float,
    b_lat: float,
    b_lon: float,
) -> float:
    """Approximate planar projection distance in metres near campus latitude."""
    cos_lat = math.cos(math.radians((a_lat + b_lat) / 2.0))
    deg_to_m_lat = 111_320.0
    deg_to_m_lon = 111_320.0 * max(0.1, abs(cos_lat))

    px = (p_lon - a_lon) * deg_to_m_lon
    py = (p_lat - a_lat) * deg_to_m_lat
    bx = (b_lon - a_lon) * deg_to_m_lon
    by = (b_lat - a_lat) * deg_to_m_lat

    denom = bx * bx + by * by
    if denom <= 1e-9:
        return math.hypot(px, py)
    t = max(0.0, min(1.0, (px * bx + py * by) / denom))
    proj_x = bx * t
    proj_y = by * t
    return math.hypot(px - proj_x, py - proj_y)


def _bearing_diff_deg(b1: float, b2: float) -> float:
    diff = abs(b1 - b2) % 360.0
    return 360.0 - diff if diff > 180.0 else diff


def select_route_sample_points(
    route_coords: Sequence[Sequence[float]],
    max_samples: int = 5,
    min_spacing_km: float = 0.25,
) -> list[tuple[int, float, float]]:
    """
    Sample up to `max_samples` representative midpoints along a route for bounded TomTom querying.
    Avoids querying every coordinate point on dense OSRM polylines.
    """
    n_segs = max(0, len(route_coords) - 1)
    if n_segs == 0:
        return []

    max_s = max(1, int(max_samples))
    if n_segs <= max_s:
        indices = list(range(n_segs))
    else:
        indices = sorted({int(round(i * (n_segs - 1) / (max_s - 1))) for i in range(max_s)})

    sampled: list[tuple[int, float, float]] = []
    last_pt: Optional[tuple[float, float]] = None
    for idx in indices:
        p1, p2 = route_coords[idx], route_coords[idx + 1]
        mid_lat = round((p1[0] + p2[0]) / 2.0, 6)
        mid_lon = round((p1[1] + p2[1]) / 2.0, 6)
        if last_pt is None or haversine_km(last_pt[0], last_pt[1], mid_lat, mid_lon) >= min_spacing_km:
            sampled.append((idx, mid_lat, mid_lon))
            last_pt = (mid_lat, mid_lon)
    if not sampled:
        p1, p2 = route_coords[0], route_coords[1]
        sampled.append((0, round((p1[0] + p2[0]) / 2.0, 6), round((p1[1] + p2[1]) / 2.0, 6)))
    return sampled


class TrafficRouteMapper:
    """
    Maps TomTom road segment flows and incidents to OSRM route segments using
    spatial proximity + bearing alignment so parallel/unrelated streets are rejected.
    """

    def __init__(
        self,
        traffic_engine: Optional[TrafficCongestionEngine] = None,
        max_match_distance_m: float = 55.0,
        max_bearing_diff_deg: float = 45.0,
    ) -> None:
        self.traffic_engine = traffic_engine or TrafficCongestionEngine()
        self.max_match_distance_m = max(5.0, float(max_match_distance_m))
        self.max_bearing_diff_deg = max(5.0, min(90.0, float(max_bearing_diff_deg)))

    def match_flow_to_segment(
        self,
        seg_start: Sequence[float],
        seg_end: Sequence[float],
        flow: TomTomFlowSegment,
    ) -> tuple[bool, Optional[float], Optional[float]]:
        """Return (matched, min_distance_m, bearing_diff_deg)."""
        seg_bearing = compute_bearing(seg_start[0], seg_start[1], seg_end[0], seg_end[1])
        mid_lat = (seg_start[0] + seg_end[0]) / 2.0
        mid_lon = (seg_start[1] + seg_end[1]) / 2.0

        if len(flow.coordinates) >= 2:
            best_dist = float("inf")
            best_bdiff = 180.0
            for i in range(len(flow.coordinates) - 1):
                f1, f2 = flow.coordinates[i], flow.coordinates[i + 1]
                d = _point_to_segment_distance_m(mid_lat, mid_lon, f1[0], f1[1], f2[0], f2[1])
                f_bearing = compute_bearing(f1[0], f1[1], f2[0], f2[1])
                # Allow same-direction alignment; reject perpendicular/unrelated roads
                bdiff = _bearing_diff_deg(seg_bearing, f_bearing)
                if d < best_dist:
                    best_dist = d
                    best_bdiff = bdiff
            matched = best_dist <= self.max_match_distance_m and best_bdiff <= self.max_bearing_diff_deg
            return matched, round(best_dist, 2), round(best_bdiff, 2)

        dist_m = haversine_km(mid_lat, mid_lon, flow.query_lat, flow.query_lon) * 1000.0
        return dist_m <= self.max_match_distance_m, round(dist_m, 2), None

    def map_observations_to_route(
        self,
        route_coords: Sequence[Sequence[float]],
        flow_segments: Sequence[TomTomFlowSegment],
        incidents: Sequence[TomTomIncident] = (),
        manual_overrides: Optional[dict[int, float]] = None,
    ) -> list[TrafficSegmentAssessment]:
        """
        Produce exact-length assessment list for `route_coords`:
          len(assessments) == max(0, len(route_coords) - 1)
        Manual overrides take highest precedence and are never overwritten by provider refreshes.
        """
        num_segs = max(0, len(route_coords) - 1)
        overrides = manual_overrides or {}
        assessments: list[TrafficSegmentAssessment] = []

        for idx in range(num_segs):
            if idx in overrides:
                mult = max(1.0, float(overrides[idx]))
                assessments.append(
                    TrafficSegmentAssessment(
                        segment_index=idx,
                        multiplier=mult,
                        category=self.traffic_engine.classify_multiplier(mult),
                        confidence=1.0,
                        road_closed=False,
                        data_source="MANUAL_CHAOS",
                        manual_override_active=True,
                    )
                )
                continue

            p1, p2 = route_coords[idx], route_coords[idx + 1]
            best_flow: Optional[TomTomFlowSegment] = None
            best_dist: Optional[float] = None
            best_bdiff: Optional[float] = None

            for flow in flow_segments:
                matched, d_m, bdiff = self.match_flow_to_segment(p1, p2, flow)
                if matched and (best_dist is None or (d_m is not None and d_m < best_dist)):
                    best_flow = flow
                    best_dist = d_m
                    best_bdiff = bdiff

            incident_closed = False
            incident_mult = 1.0
            for inc in incidents:
                if not inc.coordinates:
                    continue
                for ipt in inc.coordinates:
                    d_m = _point_to_segment_distance_m(ipt[0], ipt[1], p1[0], p1[1], p2[0], p2[1])
                    if d_m <= self.max_match_distance_m:
                        if inc.road_closed:
                            incident_closed = True
                        else:
                            incident_mult = max(incident_mult, 1.0 + 0.35 * max(1, inc.severity))

            calc = self.traffic_engine.evaluate_flow_segment(best_flow)
            if calc.is_valid:
                final_closed = calc.road_closed or incident_closed
                final_mult = max(calc.multiplier, incident_mult)
                assessments.append(
                    TrafficSegmentAssessment(
                        segment_index=idx,
                        multiplier=round(final_mult, 3),
                        category="CLOSED" if final_closed else self.traffic_engine.classify_multiplier(final_mult),
                        confidence=calc.confidence,
                        road_closed=final_closed,
                        matched_distance_m=best_dist,
                        bearing_diff_deg=best_bdiff,
                        data_source=best_flow.data_source if best_flow else "LIVE_TRAFFIC",
                    )
                )
            elif incident_closed or incident_mult > 1.0:
                assessments.append(
                    TrafficSegmentAssessment(
                        segment_index=idx,
                        multiplier=round(
                            self.traffic_engine.max_multiplier if incident_closed else incident_mult, 3
                        ),
                        category="CLOSED" if incident_closed else self.traffic_engine.classify_multiplier(incident_mult),
                        confidence=0.85,
                        road_closed=incident_closed,
                        data_source="LIVE_TRAFFIC",
                    )
                )
            else:
                assessments.append(
                    TrafficSegmentAssessment(
                        segment_index=idx,
                        multiplier=1.0,
                        category="UNKNOWN",
                        confidence=calc.confidence,
                        road_closed=False,
                        matched_distance_m=best_dist,
                        bearing_diff_deg=best_bdiff,
                        data_source="UNAVAILABLE",
                    )
                )
        return assessments
