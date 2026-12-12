from __future__ import annotations

from datetime import datetime

from config import IST_TZ
from core.traffic_engine import TrafficCongestionEngine
from core.traffic_mapping import TrafficRouteMapper, select_route_sample_points
from models.environment import TomTomFlowSegment


def test_traffic_mapping_matches_direction_rejects_parallel_and_preserves_manual():
    mapper = TrafficRouteMapper(
        traffic_engine=TrafficCongestionEngine(min_confidence=0.7),
        max_match_distance_m=50.0,
        max_bearing_diff_deg=40.0,
    )
    now = datetime.now(IST_TZ).isoformat()
    # North-bound OSRM route segment along ~78.630
    route = [
        [17.5160, 78.6300],
        [17.5200, 78.6300],
        [17.5240, 78.6300],
    ]

    # Parallel street ~120m away OR opposite/perpendicular direction must NOT match
    far_parallel = TomTomFlowSegment(
        query_lat=17.5180,
        query_lon=78.6312,  # ~127m East
        current_speed_kmh=10.0,
        free_flow_speed_kmh=40.0,
        current_travel_time_s=120.0,
        free_flow_travel_time_s=30.0,
        confidence=0.95,
        coordinates=[[17.5160, 78.6312], [17.5200, 78.6312]],
        retrieved_at=now,
    )
    perpendicular = TomTomFlowSegment(
        query_lat=17.5180,
        query_lon=78.6300,
        current_speed_kmh=10.0,
        free_flow_speed_kmh=40.0,
        current_travel_time_s=120.0,
        free_flow_travel_time_s=30.0,
        confidence=0.95,
        coordinates=[[17.5180, 78.6290], [17.5180, 78.6310]],  # Eastbound crossing Northbound
        retrieved_at=now,
    )
    aligned_match = TomTomFlowSegment(
        query_lat=17.5220,
        query_lon=78.6300,
        current_speed_kmh=20.0,
        free_flow_speed_kmh=40.0,
        current_travel_time_s=60.0,
        free_flow_travel_time_s=30.0,
        confidence=0.9,
        coordinates=[[17.5200, 78.6300], [17.5240, 78.6300]],
        retrieved_at=now,
    )

    mapped = mapper.map_observations_to_route(
        route_coords=route,
        flow_segments=[far_parallel, perpendicular, aligned_match],
        manual_overrides={0: 3.5},
    )
    assert len(mapped) == len(route) - 1
    assert mapped[0].manual_override_active is True
    assert mapped[0].multiplier == 3.5
    assert mapped[0].data_source == "MANUAL_CHAOS"

    # Segment 1 matches only the aligned segment (2.0x), ignoring parallel & perpendicular roads
    assert mapped[1].multiplier == 2.0
    assert mapped[1].data_source == "LIVE_TRAFFIC"

    samples = select_route_sample_points(route, max_samples=5)
    assert 1 <= len(samples) <= 5
