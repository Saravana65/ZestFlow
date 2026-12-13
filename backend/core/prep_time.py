from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

from models.intelligence import FoodIntelligenceResult, PrepTimeEstimate

PEAK_LUNCH_HOURS = range(12, 15)
PEAK_DINNER_HOURS = range(19, 22)


@dataclass(frozen=True)
class KitchenContext:
    quantity: int = 1
    active_kitchen_orders: int = 0
    sim_hour_ist: Optional[int] = None
    delay_minutes: float = 0.0
    historical_bias_mins: float = 0.0


class PrepTimeEstimator:
    """
    Deterministic preparation-time calculator.
    Combines an initial AI or rule-based food profile with simulation kitchen load,
    order quantity, peak-hour rush, and chaos kitchen-delay events without making
    additional LLM requests during simulation ticks or disruptions.
    """

    def __init__(
        self,
        per_extra_item_mins: float = 1.5,
        per_queued_order_mins: float = 1.25,
        peak_hour_multiplier: float = 1.15,
    ) -> None:
        self.per_extra_item_mins = per_extra_item_mins
        self.per_queued_order_mins = per_queued_order_mins
        self.peak_hour_multiplier = peak_hour_multiplier

    @staticmethod
    def is_peak_hour(sim_hour_ist: Optional[int]) -> bool:
        if sim_hour_ist is None:
            return False
        return sim_hour_ist in PEAK_LUNCH_HOURS or sim_hour_ist in PEAK_DINNER_HOURS

    def estimate(
        self,
        intelligence: FoodIntelligenceResult,
        context: Optional[KitchenContext] = None,
    ) -> PrepTimeEstimate:
        ctx = context or KitchenContext()
        base_kpt = max(1.0, float(intelligence.estimated_kpt_mins))

        extra_items = max(0, ctx.quantity - 1)
        qty_adj = round(extra_items * self.per_extra_item_mins, 2)
        queue_adj = round(max(0, ctx.active_kitchen_orders) * self.per_queued_order_mins, 2)

        peak = self.is_peak_hour(ctx.sim_hour_ist)
        peak_adj = round(base_kpt * (self.peak_hour_multiplier - 1.0), 2) if peak else 0.0
        delay_adj = round(max(0.0, float(ctx.delay_minutes)), 2)

        adjusted = base_kpt + qty_adj + queue_adj + peak_adj + delay_adj + float(ctx.historical_bias_mins)
        adjusted = round(max(1.0, min(180.0, adjusted)), 2)

        min_kpt = round(max(1.0, float(intelligence.minimum_kpt_mins)), 2)
        max_kpt = round(max(adjusted, float(intelligence.maximum_kpt_mins) + delay_adj + queue_adj), 2)
        max_kpt = min(180.0, max_kpt)

        return PrepTimeEstimate(
            base_kpt_mins=round(base_kpt, 2),
            minimum_kpt_mins=min_kpt,
            maximum_kpt_mins=max_kpt,
            adjusted_kpt_mins=adjusted,
            quantity_adjustment_mins=qty_adj,
            queue_adjustment_mins=queue_adj,
            peak_hour_adjustment_mins=peak_adj,
            delay_adjustment_mins=delay_adj,
            is_peak_hour=peak,
            confidence=intelligence.confidence,
            data_source=intelligence.data_source,
            is_estimate=True,
        )

    def recalculate_after_delay(
        self,
        current_remaining_kpt_mins: float,
        delay_minutes: float,
    ) -> float:
        """Deterministic recalculation when a kitchen delay disruption is injected."""
        return round(max(0.0, current_remaining_kpt_mins) + max(0.0, delay_minutes), 2)
