from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta
import time

from config import IST_TZ
from core.reviews import (
    LivePulseConfig,
    calculate_live_pulse,
    normalize_food_name,
    normalize_restaurant_slug,
)
from core.sentiment import AspectSentimentAnalyzer
from models.reviews import StoredReviewRecord


@dataclass
class ReviewScenarioBenchmarkResult:
    scenario_name: str
    total_records: int
    eligible_count: int
    lifetime_avg: float | None
    unweighted_recent_avg: float | None
    live_pulse_score: float | None
    confidence: str
    effective_sample_size: float
    review_tags: list[str]
    execution_ms: float
    is_synthetic_fixture: bool = True


def _make_synthetic_review(
    idx: int,
    rating: float,
    text: str,
    age_hours: float,
    eval_time: datetime,
    sentiment: AspectSentimentAnalyzer,
    dish: str = "Chicken Dum Biryani",
) -> StoredReviewRecord:
    ts = (eval_time - timedelta(hours=age_hours)).isoformat()
    sent = sentiment.analyze_deterministic(text, review_id=f"BENCH_{idx}", dish_name=dish)
    return StoredReviewRecord(
        review_id=f"BENCH_{idx}",
        restaurant_id=normalize_restaurant_slug("Mehfil Biryani"),
        restaurant_name="Mehfil Biryani",
        restaurant_branch_id="mehfil_biryani@17.516,78.627",
        food_item=dish,
        normalized_food_item=normalize_food_name(dish),
        order_id=f"SIM_{idx}",
        rating=rating,
        review_text=text,
        created_at=ts,
        retrieved_at=eval_time.isoformat(),
        source_type="DEMO_FIXTURE",
        source_url=None,
        verified_order=False,
        verification_status="DEMO_FIXTURE",
        is_demo=True,
        sentiment_score=sent.sentiment_score,
        aspect_tags=sent.aspects,
    )


def run_review_benchmark() -> list[ReviewScenarioBenchmarkResult]:
    """
    Compare Lifetime Average, Unweighted Recent Average (48h), and Exponential
    Time-Decayed Live-Pulse Rating across 6 explicitly labelled synthetic scenarios.
    """
    sentiment = AspectSentimentAnalyzer()
    eval_now = datetime(2026, 12, 12, 13, 0, tzinfo=IST_TZ)
    cfg = LivePulseConfig(window_hours=48.0, half_life_hours=6.0)

    scenarios: list[tuple[str, list[tuple[float, str, float]]]] = [
        (
            "1. High lifetime with recent negatives",
            [
                (5.0, "Amazing taste and hot serving.", 120.0),
                (5.0, "Delicious biryani and generous portions.", 96.0),
                (5.0, "Great value and timely delivery.", 72.0),
                (2.0, "Preparation took 40 minutes and arrived lukewarm.", 2.0),
                (1.5, "Cold food and slow kitchen preparation.", 1.0),
            ],
        ),
        (
            "2. Low lifetime with recent positives",
            [
                (1.5, "Slow prep and cold food last week.", 110.0),
                (2.0, "Packaging was not good earlier.", 80.0),
                (4.8, "Fresh biryani, generous portions and hot packaging.", 1.5),
                (5.0, "Excellent taste and quick preparation today.", 0.5),
            ],
        ),
        (
            "3. Very limited recent reviews",
            [
                (4.5, "Good portion size and tasty biryani.", 3.0),
            ],
        ),
        (
            "4. No eligible reviews (all stale >48h)",
            [
                (4.7, "Tasted great last week.", 70.0),
                (4.3, "Generous quantity earlier.", 90.0),
            ],
        ),
        (
            "5. Mixed dish-level feedback",
            [
                (4.5, "Great taste and generous portions.", 1.0),
                (2.5, "Taste was bland and not fresh today.", 2.0),
                (4.0, "Delicious taste and good packaging.", 4.0),
                (3.0, "Okay portion size, taste was average.", 8.0),
            ],
        ),
        (
            "6. Sudden increase in prep-delay complaints",
            [
                (4.8, "Fast preparation and hot food.", 30.0),
                (4.5, "Quick service.", 24.0),
                (2.0, "Preparation took 45 minutes, very delayed.", 1.5),
                (2.0, "Kitchen preparation slow, waited 35 minutes.", 1.0),
                (1.5, "Preparation took 40 minutes again.", 0.4),
            ],
        ),
    ]

    results: list[ReviewScenarioBenchmarkResult] = []
    for name, raw_items in scenarios:
        t0 = time.perf_counter()
        records = [
            _make_synthetic_review(idx, r, txt, age, eval_now, sentiment)
            for idx, (r, txt, age) in enumerate(raw_items, start=1)
        ]
        agg = calculate_live_pulse(
            records=records,
            restaurant_id="mehfil_biryani",
            restaurant_name="Mehfil Biryani",
            restaurant_branch_id="mehfil_biryani@17.516,78.627",
            sim_eval_time=eval_now,
            food_item="Chicken Dum Biryani",
            config=cfg,
        )
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 3)
        results.append(
            ReviewScenarioBenchmarkResult(
                scenario_name=name,
                total_records=len(records),
                eligible_count=agg.eligible_count,
                lifetime_avg=agg.lifetime_avg_rating,
                unweighted_recent_avg=agg.unweighted_recent_avg,
                live_pulse_score=agg.live_pulse_score,
                confidence=agg.confidence,
                effective_sample_size=agg.effective_sample_size,
                review_tags=agg.review_tags,
                execution_ms=elapsed_ms,
                is_synthetic_fixture=True,
            )
        )
    return results


if __name__ == "__main__":  # pragma: no cover
    for row in run_review_benchmark():
        print(
            f"{row.scenario_name} | elig={row.eligible_count}/{row.total_records} | "
            f"lifetime={row.lifetime_avg} | recent_avg={row.unweighted_recent_avg} | "
            f"live_pulse={row.live_pulse_score} | conf={row.confidence} (neff={row.effective_sample_size}) | "
            f"tags={row.review_tags} | {row.execution_ms}ms"
        )
