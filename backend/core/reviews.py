from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta
import math
import re
from typing import Iterable, Optional
import uuid

from agents.review_grounding import ReviewGroundingAgent
from config import IST_TZ
from core.review_integrity import (
    ReviewAuthorizationError,
    ReviewIntegrityGuard,
    ReviewValidationError,
)
from core.sentiment import AspectSentimentAnalyzer
from database.cache import SQLiteCacheManager
from database.review_repository import ReviewRepository
from models.reviews import (
    AspectCategory,
    CRITICAL_QUALITY_TAGS,
    LivePulseAggregation,
    POSITIVE_QUALITY_TAGS,
    PublicReviewItem,
    QualityTag,
    ReviewConfidence,
    ReviewScope,
    ReviewSourceType,
    ReviewSummaryResponse,
    StoredReviewRecord,
    StructuredRatings,
)


def normalize_restaurant_slug(name: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "_", (name or "").strip().lower()).strip("_")
    return cleaned or "unknown_restaurant"


def normalize_food_name(food_item: str) -> str:
    cleaned = re.sub(r"[^a-z0-9\s]+", " ", (food_item or "").strip().lower())
    return " ".join(cleaned.split()) or "unknown_dish"


def build_restaurant_branch_id(
    restaurant_name: str,
    branch_hint: Optional[str] = None,
    coords: Optional[list[float]] = None,
) -> str:
    """
    Build a branch-specific canonical identifier using restaurant name + geographic/address
    grounding so distinct branches (e.g. Keesara vs Miyapur) are strictly separated.
    """
    base = normalize_restaurant_slug(restaurant_name)
    if coords is not None and len(coords) == 2:
        lat_bucket = round(float(coords[0]), 3)
        lon_bucket = round(float(coords[1]), 3)
        return f"{base}@{lat_bucket:.3f},{lon_bucket:.3f}"
    hint = normalize_restaurant_slug(branch_hint or "")
    if hint and hint != base:
        # Remove duplicated restaurant name tokens from display_address if present
        return f"{base}@{hint[:48]}"
    return f"{base}@default"


@dataclass(frozen=True)
class LivePulseConfig:
    enabled: bool = True
    window_hours: float = 48.0
    half_life_hours: float = 6.0
    min_confidence_sample_size: int = 3
    high_confidence_sample_size: float = 6.0
    high_confidence_min_count: int = 8
    max_tags: int = 3
    demo_mode: bool = False
    external_grounding_enabled: bool = False
    cache_ttl_seconds: int = 300


def compute_decay_lambda(half_life_hours: float) -> float:
    if half_life_hours <= 0.0:
        raise ValueError("half_life_hours must be > 0")
    return math.log(2.0) / float(half_life_hours)


def classify_confidence(
    eligible_count: int,
    effective_sample_size: float,
    total_weight: float,
    min_sample_size: int = 3,
    high_eff_threshold: float = 6.0,
    high_count_threshold: int = 8,
) -> ReviewConfidence:
    if eligible_count == 0 or total_weight <= 1e-12:
        return "INSUFFICIENT_DATA"
    if eligible_count < min_sample_size or effective_sample_size < float(min_sample_size):
        return "LOW"
    if eligible_count >= high_count_threshold and effective_sample_size >= high_eff_threshold:
        return "HIGH"
    return "MEDIUM"


def extract_evidence_tags(
    eligible_records: list[tuple[StoredReviewRecord, float]],
    confidence: ReviewConfidence,
    max_tags: int = 3,
) -> list[str]:
    """
    Generate evidence-backed tags directly from aspect counts and actual review ages.
    Never invents counts, never emits 'last 2h' unless supporting reviews fall within 2h,
    and avoids misleading tags when evidence is insufficient.
    """
    n = len(eligible_records)
    if n == 0 or confidence == "INSUFFICIENT_DATA":
        return []

    aspect_pos: dict[AspectCategory, int] = {}
    aspect_neg: dict[AspectCategory, int] = {}
    aspect_recent_2h: dict[AspectCategory, tuple[int, int]] = {}

    for rec, age_hours in eligible_records:
        seen_in_rec: set[tuple[AspectCategory, str]] = set()
        for asp in rec.aspect_tags:
            if asp.polarity == "NEUTRAL":
                continue
            key = (asp.aspect, asp.polarity)
            if key in seen_in_rec:
                continue
            seen_in_rec.add(key)
            if asp.polarity == "POSITIVE":
                aspect_pos[asp.aspect] = aspect_pos.get(asp.aspect, 0) + 1
            elif asp.polarity == "NEGATIVE":
                aspect_neg[asp.aspect] = aspect_neg.get(asp.aspect, 0) + 1

            if 0.0 <= age_hours <= 2.0:
                p2, n2 = aspect_recent_2h.get(asp.aspect, (0, 0))
                if asp.polarity == "POSITIVE":
                    aspect_recent_2h[asp.aspect] = (p2 + 1, n2)
                else:
                    aspect_recent_2h[asp.aspect] = (p2, n2 + 1)

    candidates: list[tuple[int, str]] = []

    prep_neg = aspect_neg.get("PREPARATION_SPEED", 0)
    if prep_neg >= 2:
        suffix = " (last 2h)" if aspect_recent_2h.get("PREPARATION_SPEED", (0, 0))[1] >= 2 else ""
        candidates.append((prep_neg * 3, f"{prep_neg} of {n} recent reviews noted prep delays{suffix}"))
    elif prep_neg == 1 and n >= 2:
        candidates.append((2, "Recent preparation delay reported"))

    portion_pos = aspect_pos.get("PORTION_SIZE", 0)
    if portion_pos >= 2 or (portion_pos == 1 and n <= 2):
        suffix = " (last 2h)" if aspect_recent_2h.get("PORTION_SIZE", (0, 0))[0] >= 1 else ""
        candidates.append((portion_pos * 2, f"Generous portions{suffix}" if not suffix or portion_pos >= 2 else "Generous portions (last 2h)"))

    pack_pos = aspect_pos.get("PACKAGING", 0)
    pack_neg = aspect_neg.get("PACKAGING", 0)
    if pack_pos >= 2 and pack_pos > pack_neg:
        candidates.append((pack_pos * 2, "Good packaging"))
    elif pack_neg >= 2:
        candidates.append((pack_neg * 2, "Packaging concerns reported"))

    temp_pos = aspect_pos.get("FOOD_TEMPERATURE", 0)
    temp_neg = aspect_neg.get("FOOD_TEMPERATURE", 0)
    if temp_pos >= 2 and temp_pos > temp_neg:
        candidates.append((temp_pos * 2, "Frequently served hot"))
    elif temp_neg >= 2:
        candidates.append((temp_neg * 2, "Temperature loss reported"))

    taste_pos = aspect_pos.get("TASTE", 0)
    taste_neg = aspect_neg.get("TASTE", 0)
    if taste_pos >= 2 and taste_neg >= 1:
        candidates.append((taste_pos + taste_neg, "Mixed feedback on taste"))
    elif taste_pos >= 2 and taste_neg == 0:
        candidates.append((taste_pos * 2, "Consistent positive taste"))
    elif taste_neg >= 2 and taste_pos == 0:
        candidates.append((taste_neg * 2, "Taste complaints reported"))

    if confidence == "LOW" and len(candidates) < max_tags:
        candidates.append((1, f"Limited recent reviews ({n})"))

    candidates.sort(key=lambda item: (-item[0], item[1]))
    tags: list[str] = []
    for _, tag in candidates:
        if tag not in tags:
            tags.append(tag)
        if len(tags) >= max_tags:
            break
    return tags


def calculate_live_pulse(
    records: Iterable[StoredReviewRecord],
    restaurant_id: str,
    restaurant_name: str,
    restaurant_branch_id: str,
    sim_eval_time: datetime,
    wall_eval_time: Optional[datetime] = None,
    food_item: Optional[str] = None,
    scope: str = "DISH",
    config: Optional[LivePulseConfig] = None,
) -> LivePulseAggregation:
    """
    Compute the exponentially time-decayed Live-Pulse score:
      S_live = sum(r_i * exp(-lambda * age_i)) / sum(exp(-lambda * age_i))
      lambda = ln(2) / half_life_hours
    Evaluates simulated records on sim_eval_time and external records on wall_eval_time
    so distinct clock domains are never erroneously subtracted against each other.
    """
    cfg = config or LivePulseConfig()
    lam = compute_decay_lambda(cfg.half_life_hours)
    wall_ref = wall_eval_time or datetime.now(IST_TZ)
    all_records = list(records)

    valid_lifetime_ratings: list[float] = []
    eligible: list[tuple[StoredReviewRecord, float]] = []
    domains_used: set[str] = set()
    source_breakdown: dict[str, int] = {}
    contains_demo = False

    for rec in all_records:
        if rec.is_demo or rec.source_type == "DEMO_FIXTURE":
            contains_demo = True
        if not (1.0 <= rec.rating <= 5.0):
            continue

        try:
            created_dt = datetime.fromisoformat(rec.created_at)
            if created_dt.tzinfo is None or created_dt.utcoffset() is None:
                continue
        except ValueError:
            continue

        if rec.source_type == "EXTERNAL_PUBLIC":
            ref_dt = wall_ref
            domain = "WALL_CLOCK"
        else:
            ref_dt = sim_eval_time
            domain = "SIM_CLOCK"

        age_hours = (ref_dt.timestamp() - created_dt.timestamp()) / 3600.0
        # Reject future timestamps relative to the record's own clock domain
        if age_hours < -0.001:
            continue
        age_hours = max(0.0, age_hours)

        valid_lifetime_ratings.append(float(rec.rating))
        if age_hours <= cfg.window_hours:
            eligible.append((rec, age_hours))
            domains_used.add(domain)
            source_breakdown[rec.source_type] = source_breakdown.get(rec.source_type, 0) + 1

    lifetime_avg = (
        round(sum(valid_lifetime_ratings) / len(valid_lifetime_ratings), 3)
        if valid_lifetime_ratings
        else None
    )

    if not eligible:
        return LivePulseAggregation(
            restaurant_id=restaurant_id,
            restaurant_name=restaurant_name,
            restaurant_branch_id=restaurant_branch_id,
            food_item=food_item,
            scope=scope,  # type: ignore[arg-type]
            live_pulse_score=None,
            lifetime_avg_rating=lifetime_avg,
            unweighted_recent_avg=None,
            review_tags=[],
            eligible_count=0,
            total_lifetime_count=len(valid_lifetime_ratings),
            total_weighted_contribution=0.0,
            effective_sample_size=0.0,
            hours_since_latest_review=None,
            confidence="INSUFFICIENT_DATA",
            window_hours=cfg.window_hours,
            half_life_hours=cfg.half_life_hours,
            lambda_decay=round(lam, 6),
            source_breakdown={},
            clock_domain="NONE",
            contains_demo_data=contains_demo,
            evaluated_at=sim_eval_time.isoformat(),
        )

    # Shift ages by min_age for numerically stable softmax/exponential weighting,
    # while still tracking true unshifted total weight sum(exp(-lambda * age_i)).
    min_age = min(age for _, age in eligible)
    shifted_weights = [math.exp(-lam * (age - min_age)) for _, age in eligible]
    raw_weights = [math.exp(-lam * age) for _, age in eligible]

    sum_shifted = sum(shifted_weights)
    sum_raw = sum(raw_weights)
    weighted_ratings = sum(float(rec.rating) * w for (rec, _), w in zip(eligible, shifted_weights))

    live_score = max(1.0, min(5.0, weighted_ratings / sum_shifted))
    unweighted_recent = sum(float(rec.rating) for rec, _ in eligible) / len(eligible)

    sum_sq_weights = sum(w * w for w in raw_weights)
    eff_n = (sum_raw * sum_raw / sum_sq_weights) if sum_sq_weights > 0.0 else 0.0

    confidence = classify_confidence(
        eligible_count=len(eligible),
        effective_sample_size=eff_n,
        total_weight=sum_raw,
        min_sample_size=cfg.min_confidence_sample_size,
        high_eff_threshold=cfg.high_confidence_sample_size,
        high_count_threshold=cfg.high_confidence_min_count,
    )
    tags = extract_evidence_tags(eligible, confidence=confidence, max_tags=cfg.max_tags)

    clock_domain = (
        next(iter(domains_used)) if len(domains_used) == 1 else "SIM_CLOCK"
    )
    return LivePulseAggregation(
        restaurant_id=restaurant_id,
        restaurant_name=restaurant_name,
        restaurant_branch_id=restaurant_branch_id,
        food_item=food_item,
        scope=scope,  # type: ignore[arg-type]
        live_pulse_score=round(live_score, 2),
        lifetime_avg_rating=lifetime_avg,
        unweighted_recent_avg=round(unweighted_recent, 3),
        review_tags=tags,
        eligible_count=len(eligible),
        total_lifetime_count=len(valid_lifetime_ratings),
        total_weighted_contribution=round(sum_raw, 4),
        effective_sample_size=round(eff_n, 3),
        hours_since_latest_review=round(min_age, 3),
        confidence=confidence,
        window_hours=cfg.window_hours,
        half_life_hours=cfg.half_life_hours,
        lambda_decay=round(lam, 6),
        source_breakdown=source_breakdown,
        clock_domain=clock_domain,  # type: ignore[arg-type]
        contains_demo_data=contains_demo,
        evaluated_at=sim_eval_time.isoformat(),
    )


def build_demo_fixture_reviews(
    restaurant_name: str,
    restaurant_branch_id: str,
    food_item: str,
    sim_now: datetime,
    sentiment_analyzer: AspectSentimentAnalyzer,
) -> list[StoredReviewRecord]:
    """
    Explicitly labelled demonstration review fixtures for offline demos and tests.
    Never presented as real public customer reviews or verified transactions.
    """
    norm_dish = normalize_food_name(food_item)
    rest_id = normalize_restaurant_slug(restaurant_name)
    samples = [
        (4.5, f"{food_item} had generous portions and good packaging, arrived hot.", 1.5),
        (4.0, f"{food_item} tasted good, though preparation took slightly longer.", 5.0),
    ]
    fixtures: list[StoredReviewRecord] = []
    for idx, (rating, text, age_h) in enumerate(samples):
        ts = (sim_now - timedelta(hours=age_h)).isoformat()
        sent = sentiment_analyzer.analyze_deterministic(text, dish_name=food_item)
        fixtures.append(
            StoredReviewRecord(
                review_id=f"DEMO_{rest_id}_{idx + 1}",
                restaurant_id=rest_id,
                restaurant_name=restaurant_name,
                restaurant_branch_id=restaurant_branch_id,
                food_item=food_item,
                normalized_food_item=norm_dish,
                order_id=None,
                rating=rating,
                review_text=text,
                created_at=ts,
                retrieved_at=sim_now.isoformat(),
                source_type="DEMO_FIXTURE",
                source_url=None,
                verified_order=False,
                verification_status="DEMO_FIXTURE",
                is_demo=True,
                sentiment_score=sent.sentiment_score,
                aspect_tags=sent.aspects,
            )
        )
    return fixtures


class LivePulseReviewEngine:
    """
    Coordinates review persistence, sentiment analysis, external grounding ingestion,
    time-decayed Live-Pulse calculation, and SQLite caching.
    """

    def __init__(
        self,
        repository: ReviewRepository,
        sentiment_analyzer: AspectSentimentAnalyzer,
        integrity_guard: ReviewIntegrityGuard,
        cache: Optional[SQLiteCacheManager] = None,
        review_grounding_agent: Optional[ReviewGroundingAgent] = None,
        config: Optional[LivePulseConfig] = None,
    ) -> None:
        self.repository = repository
        self.sentiment_analyzer = sentiment_analyzer
        self.integrity_guard = integrity_guard
        self.cache = cache
        self.review_grounding_agent = review_grounding_agent
        self.config = config or LivePulseConfig()

    async def submit_verified_order_review(
        self,
        order_id: str,
        restaurant_name: str,
        restaurant_branch_id: str,
        food_item: str,
        rating: float,
        review_text: str,
        provided_token: Optional[str],
        sim_now: datetime,
        created_at: Optional[datetime] = None,
        actor_key: str = "default",
        restaurant_id: Optional[str] = None,
        menu_item_id: Optional[str] = None,
        review_scope: ReviewScope = "FOOD_ITEM",
        quality_tags: Optional[list[QualityTag]] = None,
        structured_ratings: Optional[StructuredRatings] = None,
        reviewer_display_name: Optional[str] = None,
        customer_session_id: Optional[str] = None,
        order_uid: Optional[str] = None,
        skip_token_check: bool = False,
    ) -> StoredReviewRecord:
        if not skip_token_check and not self.integrity_guard.verify_order_review_token(
            order_id, provided_token
        ):
            raise ReviewAuthorizationError("Missing or invalid order review authorization token")

        self.integrity_guard.check_rate_limit(actor_key)
        clean_rating = self.integrity_guard.validate_rating(rating)
        clean_text = self.integrity_guard.validate_and_check_spam(review_text)

        review_dt = (
            self.integrity_guard.validate_timestamp(created_at, eval_now=sim_now)
            if created_at is not None
            else sim_now
        )

        norm_dish = normalize_food_name(food_item)
        dup_since = (sim_now - timedelta(hours=self.config.window_hours)).timestamp()
        if await self.repository.has_duplicate_text(
            restaurant_branch_id=restaurant_branch_id,
            normalized_food_item=norm_dish,
            review_text=clean_text,
            source_type="VERIFIED_SIM_ORDER",
            since_ts=dup_since,
        ):
            raise ReviewValidationError("Duplicate suspicious review text detected for this dish")

        review_id = f"REV_{uuid.uuid4().hex[:12].upper()}"
        sentiment = await self.sentiment_analyzer.analyze(
            clean_text, review_id=review_id, dish_name=food_item
        )
        safe_display_name = (
            " ".join((reviewer_display_name or "").strip().split()) or "Verified Campus Diner"
        )
        record = StoredReviewRecord(
            review_id=review_id,
            restaurant_id=restaurant_id or normalize_restaurant_slug(restaurant_name),
            restaurant_name=restaurant_name,
            restaurant_branch_id=restaurant_branch_id,
            menu_item_id=menu_item_id if review_scope == "FOOD_ITEM" else None,
            review_scope=review_scope,
            food_item=food_item,
            normalized_food_item=norm_dish,
            order_id=order_id,
            reviewer_display_name=safe_display_name[:60],
            rating=clean_rating,
            review_text=clean_text,
            quality_tags=list(quality_tags or []),
            structured_ratings=structured_ratings,
            created_at=review_dt.isoformat(),
            updated_at=review_dt.isoformat(),
            retrieved_at=sim_now.isoformat(),
            source_type="VERIFIED_SIM_ORDER",
            source_url=None,
            verified_order=True,
            verification_status="VERIFIED_SIM_ORDER",
            is_demo=False,
            sentiment_score=sentiment.sentiment_score,
            aspect_tags=sentiment.aspects,
        )
        await self.repository.insert_review(
            record, customer_session_id=customer_session_id, order_uid=order_uid
        )
        if self.cache is not None:
            await self.cache.invalidate_review_pulse(restaurant_branch_id)
        return record

    async def ingest_external_reviews(
        self,
        restaurant_name: str,
        restaurant_branch_id: str,
        food_item: str,
        restaurant_location: str = "",
    ) -> int:
        """Optionally ingest permitted external reviews when enabled; skips records lacking valid rating/timestamp."""
        if (
            not self.config.external_grounding_enabled
            or self.review_grounding_agent is None
        ):
            return 0

        grounded = await self.review_grounding_agent.fetch_grounded_reviews(
            restaurant=restaurant_name,
            food_item=food_item,
            restaurant_location=restaurant_location,
        )
        ingested = 0
        wall_now = datetime.now(IST_TZ)
        for item in grounded.reviews:
            # Never fabricate ratings or infer missing external timestamps as recent!
            if item.rating is None or not item.review_timestamp:
                continue
            try:
                parsed_ts = self.integrity_guard.validate_timestamp(
                    datetime.fromisoformat(item.review_timestamp), eval_now=wall_now
                )
            except Exception:
                continue

            clean_text = item.review_text.strip()
            if len(clean_text) < 3:
                continue

            target_dish = item.dish_association or food_item
            review_id = f"EXT_{uuid.uuid4().hex[:12].upper()}"
            sentiment = await self.sentiment_analyzer.analyze(
                clean_text, review_id=review_id, dish_name=target_dish
            )
            record = StoredReviewRecord(
                review_id=review_id,
                restaurant_id=normalize_restaurant_slug(restaurant_name),
                restaurant_name=restaurant_name,
                restaurant_branch_id=restaurant_branch_id,
                food_item=target_dish,
                normalized_food_item=normalize_food_name(target_dish),
                order_id=None,
                rating=round(float(item.rating), 2),
                review_text=clean_text,
                created_at=parsed_ts.isoformat(),
                retrieved_at=item.retrieved_at,
                source_type="EXTERNAL_PUBLIC",
                source_url=item.source.url,
                verified_order=False,
                verification_status=item.verification_status,
                is_demo=False,
                sentiment_score=sentiment.sentiment_score,
                aspect_tags=sentiment.aspects,
            )
            try:
                await self.repository.insert_review(record)
                ingested += 1
            except Exception:
                continue

        if ingested > 0 and self.cache is not None:
            await self.cache.invalidate_review_pulse(restaurant_branch_id)
        return ingested

    async def get_pulse(
        self,
        restaurant_name: str,
        restaurant_branch_id: str,
        sim_eval_time: datetime,
        food_item: Optional[str] = None,
        include_demo: bool = False,
        bypass_cache: bool = False,
        restaurant_id: Optional[str] = None,
    ) -> tuple[LivePulseAggregation, list[StoredReviewRecord]]:
        rest_id = restaurant_id or normalize_restaurant_slug(restaurant_name)
        use_demo = include_demo or self.config.demo_mode
        norm_dish = normalize_food_name(food_item) if food_item else None
        scope = "DISH" if norm_dish else "RESTAURANT"

        if not self.config.enabled:
            empty = calculate_live_pulse(
                records=[],
                restaurant_id=rest_id,
                restaurant_name=restaurant_name,
                restaurant_branch_id=restaurant_branch_id,
                sim_eval_time=sim_eval_time,
                food_item=food_item,
                scope=scope,
                config=self.config,
            )
            return empty, []

        # Cache lookup (only when not requesting transient demo override; demo queries use distinct cache key)
        sim_bucket = int(sim_eval_time.timestamp() // 30)
        cache_key = f"{restaurant_branch_id}|{norm_dish or '*'}|{int(use_demo)}|{sim_bucket}"
        if self.cache is not None and not bypass_cache:
            cached = await self.cache.get_review_pulse(cache_key)
            if cached is not None:
                try:
                    agg = LivePulseAggregation.model_validate(cached)
                    agg = agg.model_copy(update={"cache_status": "HIT"})
                    rows = await self.repository.query_reviews(
                        restaurant_branch_id=restaurant_branch_id,
                        normalized_food_item=norm_dish,
                        include_demo=use_demo,
                        restaurant_id=restaurant_id,
                    )
                    return agg, rows
                except Exception:
                    pass

        records = await self.repository.query_reviews(
            restaurant_branch_id=restaurant_branch_id,
            normalized_food_item=norm_dish,
            include_demo=use_demo,
            restaurant_id=restaurant_id,
        )
        if not records and use_demo and food_item:
            records = build_demo_fixture_reviews(
                restaurant_name=restaurant_name,
                restaurant_branch_id=restaurant_branch_id,
                food_item=food_item,
                sim_now=sim_eval_time,
                sentiment_analyzer=self.sentiment_analyzer,
            )

        agg = calculate_live_pulse(
            records=records,
            restaurant_id=rest_id,
            restaurant_name=restaurant_name,
            restaurant_branch_id=restaurant_branch_id,
            sim_eval_time=sim_eval_time,
            wall_eval_time=datetime.now(IST_TZ),
            food_item=food_item,
            scope=scope,
            config=self.config,
        )
        agg = agg.model_copy(update={"cache_status": "MISS"})

        if self.cache is not None and records:
            await self.cache.set_review_pulse(
                cache_key=cache_key,
                restaurant_branch_id=restaurant_branch_id,
                payload=agg.model_dump(mode="json"),
                ttl_seconds=self.config.cache_ttl_seconds,
            )
        return agg, records


def classify_rating_sentiment(rating: float) -> str:
    if rating >= 4.0:
        return "POSITIVE"
    if rating >= 2.5:
        return "NEUTRAL"
    return "CRITICAL"


def to_public_review_item(record: StoredReviewRecord) -> PublicReviewItem:
    return PublicReviewItem(
        review_id=record.review_id,
        order_id=record.order_id,
        restaurant_id=record.restaurant_id,
        restaurant_name=record.restaurant_name,
        menu_item_id=record.menu_item_id,
        review_scope=record.review_scope,
        food_item=record.food_item,
        reviewer_display_name=record.reviewer_display_name,
        rating=record.rating,
        sentiment_category=classify_rating_sentiment(record.rating),  # type: ignore[arg-type]
        review_text=record.review_text,
        quality_tags=list(record.quality_tags),
        structured_ratings=record.structured_ratings,
        created_at=record.created_at,
        updated_at=record.updated_at,
        verified_order=record.verified_order,
        is_demo_review=record.is_demo,
    )


def build_review_summary_from_records(
    records: list[StoredReviewRecord],
    *,
    restaurant_id: str,
    menu_item_id: Optional[str] = None,
    eval_time: datetime,
    window_hours: float = 48.0,
    half_life_hours: float = 6.0,
    min_confidence_sample_size: int = 3,
) -> ReviewSummaryResponse:
    eval_ts = eval_time.timestamp()
    dist: dict[str, int] = {"1": 0, "2": 0, "3": 0, "4": 0, "5": 0}
    valid_records: list[tuple[StoredReviewRecord, float]] = []

    for rec in records:
        try:
            rec_ts = datetime.fromisoformat(rec.created_at).timestamp()
        except Exception:
            continue
        if rec_ts > eval_ts + 2.0:
            continue
        valid_records.append((rec, rec_ts))
        bucket = str(max(1, min(5, int(round(rec.rating)))))
        dist[bucket] += 1

    total_count = len(valid_records)
    if total_count == 0:
        return ReviewSummaryResponse(
            restaurant_id=restaurant_id,
            menu_item_id=menu_item_id,
            average_rating=None,
            total_review_count=0,
            recent_average_rating=None,
            recent_review_count=0,
            recent_window_hours=window_hours,
            live_pulse_score=None,
            rating_distribution=dist,
            positive_tags=[],
            critical_tags=[],
            latest_review_at=None,
            confidence="INSUFFICIENT_DATA",
            data_status="INSUFFICIENT_DATA",
        )

    historical_avg = round(sum(r.rating for r, _ in valid_records) / total_count, 2)
    latest_rec = max(valid_records, key=lambda pair: pair[1])[0]

    lam = compute_decay_lambda(half_life_hours)
    recent_cutoff = eval_ts - (window_hours * 3600.0)
    recent_pairs = [(r, ts) for r, ts in valid_records if ts >= recent_cutoff]
    recent_count = len(recent_pairs)

    recent_avg: Optional[float] = None
    live_pulse: Optional[float] = None
    confidence: ReviewConfidence = "INSUFFICIENT_DATA"

    if recent_count > 0:
        recent_avg = round(sum(r.rating for r, _ in recent_pairs) / recent_count, 2)
        weighted_sum = 0.0
        total_w = 0.0
        sum_w2 = 0.0
        for rec, ts in recent_pairs:
            delta_h = max(0.0, (eval_ts - ts) / 3600.0)
            w = math.exp(-lam * delta_h)
            weighted_sum += w * rec.rating
            total_w += w
            sum_w2 += w * w
        if total_w > 1e-12:
            live_pulse = round(max(1.0, min(5.0, weighted_sum / total_w)), 2)
            eff_n = (total_w * total_w) / sum_w2 if sum_w2 > 1e-12 else 0.0
            confidence = classify_confidence(
                eligible_count=recent_count,
                effective_sample_size=eff_n,
                total_weight=total_w,
                min_sample_size=min_confidence_sample_size,
            )

    pos_counts: dict[str, int] = {}
    crit_counts: dict[str, int] = {}
    for rec, _ in valid_records:
        for tag in rec.quality_tags:
            if tag in POSITIVE_QUALITY_TAGS:
                pos_counts[tag] = pos_counts.get(tag, 0) + 1
            elif tag in CRITICAL_QUALITY_TAGS:
                crit_counts[tag] = crit_counts.get(tag, 0) + 1

    positive_tags = [k for k, _ in sorted(pos_counts.items(), key=lambda x: (-x[1], x[0]))[:5]]
    critical_tags = [k for k, _ in sorted(crit_counts.items(), key=lambda x: (-x[1], x[0]))[:5]]

    return ReviewSummaryResponse(
        restaurant_id=restaurant_id,
        menu_item_id=menu_item_id,
        average_rating=historical_avg,
        total_review_count=total_count,
        recent_average_rating=recent_avg,
        recent_review_count=recent_count,
        recent_window_hours=window_hours,
        live_pulse_score=live_pulse,
        rating_distribution=dist,
        positive_tags=positive_tags,
        critical_tags=critical_tags,
        latest_review_at=latest_rec.created_at,
        confidence=confidence,
        data_status="AVAILABLE",
    )
