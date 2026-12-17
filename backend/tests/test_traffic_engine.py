from __future__ import annotations

from datetime import datetime

from config import IST_TZ
from core.traffic_engine import TrafficCongestionEngine
from models.environment import TomTomFlowSegment


def test_traffic_multiplier_zero_speed_closure_and_confidence():
    engine = TrafficCongestionEngine(min_confidence=0.7, max_multiplier=10.0)
    now = datetime.now(IST_TZ).isoformat()

    # 40 km/h free-flow / 20 km/h current = 2.0x HEAVY
    seg = TomTomFlowSegment(
        query_lat=17.5,
        query_lon=78.6,
        current_speed_kmh=20.0,
        free_flow_speed_kmh=40.0,
        current_travel_time_s=90.0,
        free_flow_travel_time_s=45.0,
        confidence=0.88,
        road_closure=False,
        retrieved_at=now,
    )
    res = engine.evaluate_flow_segment(seg)
    assert res.is_valid is True
    assert res.multiplier == 2.0
    assert res.category == "HEAVY"

    # Zero current speed (with no valid travel time fallback) uses max_multiplier cap cleanly
    zero_spd = seg.model_copy(update={"current_speed_kmh": 0.0, "current_travel_time_s": 0.0})
    z_res = engine.evaluate_flow_segment(zero_spd)
    assert z_res.multiplier == 10.0
    assert z_res.category == "SEVERE"

    # When current speed is zero but valid travel times exist, falls back to travel-time ratio
    tt_fallback = seg.model_copy(update={"current_speed_kmh": 0.0})
    tt_res = engine.evaluate_flow_segment(tt_fallback)
    assert tt_res.multiplier == 2.0
    assert tt_res.category == "HEAVY"

    # Road closure reported cleanly
    closed = seg.model_copy(update={"road_closure": True})
    c_res = engine.evaluate_flow_segment(closed)
    assert c_res.road_closed is True
    assert c_res.category == "CLOSED"

    # Low-confidence data stays UNKNOWN instead of inventing congestion
    low_conf = seg.model_copy(update={"confidence": 0.35})
    l_res = engine.evaluate_flow_segment(low_conf)
    assert l_res.is_valid is False
    assert l_res.category == "UNKNOWN"
    assert l_res.multiplier == 1.0
