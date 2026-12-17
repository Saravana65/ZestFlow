from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

from models.environment import CongestionCategory, TomTomFlowSegment


@dataclass(frozen=True)
class TrafficCalculation:
    multiplier: float
    category: CongestionCategory
    confidence: float
    road_closed: bool
    is_valid: bool
    reason: str = ""


class TrafficCongestionEngine:
    """
    Calculates traffic slowdown multipliers and congestion categories safely:
      traffic_multiplier = free_flow_speed / current_speed
      (or current_travel_time / free_flow_travel_time when speeds unavailable).
    Rejects low-confidence or invalid observations cleanly instead of fabricating congestion.
    """

    def __init__(
        self,
        min_confidence: float = 0.7,
        max_multiplier: float = 10.0,
    ) -> None:
        self.min_confidence = max(0.0, min(1.0, float(min_confidence)))
        self.max_multiplier = max(1.0, float(max_multiplier))

    def classify_multiplier(self, multiplier: float, road_closed: bool = False) -> CongestionCategory:
        if road_closed:
            return "CLOSED"
        if multiplier < 1.15:
            return "FREE_FLOW"
        if multiplier < 1.50:
            return "MODERATE"
        if multiplier < 2.25:
            return "HEAVY"
        return "SEVERE"

    def evaluate_flow_segment(
        self,
        segment: Optional[TomTomFlowSegment],
    ) -> TrafficCalculation:
        if segment is None:
            return TrafficCalculation(
                multiplier=1.0,
                category="UNKNOWN",
                confidence=0.0,
                road_closed=False,
                is_valid=False,
                reason="missing_observation",
            )

        if segment.confidence < self.min_confidence:
            return TrafficCalculation(
                multiplier=1.0,
                category="UNKNOWN",
                confidence=segment.confidence,
                road_closed=False,
                is_valid=False,
                reason=f"low_confidence:{segment.confidence}",
            )

        if segment.road_closure:
            return TrafficCalculation(
                multiplier=self.max_multiplier,
                category="CLOSED",
                confidence=segment.confidence,
                road_closed=True,
                is_valid=True,
                reason="road_closure_reported",
            )

        raw_mult: Optional[float] = None
        if segment.free_flow_speed_kmh > 0.0 and segment.current_speed_kmh > 0.0:
            raw_mult = segment.free_flow_speed_kmh / segment.current_speed_kmh
        elif segment.free_flow_travel_time_s > 0.0 and segment.current_travel_time_s > 0.0:
            raw_mult = segment.current_travel_time_s / segment.free_flow_travel_time_s
        elif segment.current_speed_kmh <= 0.0 and segment.free_flow_speed_kmh > 0.0:
            # Stopped traffic without closure flag -> cap at severe slowdown safely
            raw_mult = self.max_multiplier

        if raw_mult is None:
            return TrafficCalculation(
                multiplier=1.0,
                category="UNKNOWN",
                confidence=segment.confidence,
                road_closed=False,
                is_valid=False,
                reason="invalid_speed_and_duration",
            )

        clamped = round(max(1.0, min(self.max_multiplier, float(raw_mult))), 3)
        return TrafficCalculation(
            multiplier=clamped,
            category=self.classify_multiplier(clamped, road_closed=False),
            confidence=segment.confidence,
            road_closed=False,
            is_valid=True,
        )
