from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import ValidationError

from agents.gemini_client import GeminiClientWrapper
from agents.web_grounding import WebGroundingAgent
from config import IST_TZ
from core.food_profile import build_rule_based_food_intelligence, normalize_location_label
from database.cache import SQLiteCacheManager
from models.intelligence import (
    AI_PROMPT_VERSION,
    AI_SCHEMA_VERSION,
    FoodIntelligenceResult,
    GroundingSourceRef,
    RawGeminiFoodIntelligence,
    WebGroundingResult,
)


class FoodIntelligenceAgent:
    """
    Autonomous food intelligence coordinator combining:
    1. Persistent schema-versioned SQLite cache (cache-first)
    2. Optional Gemini Google Search Grounding (when explicitly enabled)
    3. Gemini structured estimation with strict Pydantic validation
    4. Conservative rule-based profile fallback (always available offline/on quota exhaustion)
    """

    def __init__(
        self,
        gemini_client: GeminiClientWrapper,
        web_grounding_agent: Optional[WebGroundingAgent] = None,
        cache: Optional[SQLiteCacheManager] = None,
        fallback_enabled: bool = True,
    ) -> None:
        self.gemini_client = gemini_client
        self.web_grounding_agent = web_grounding_agent
        self.cache = cache
        self.fallback_enabled = fallback_enabled

    async def resolve_food_intelligence(
        self,
        restaurant: str,
        food_item: str,
        campus_location: str,
        resolved_branch: Optional[str] = None,
        restaurant_location: Optional[str] = None,
        target_time: Optional[str] = None,
    ) -> FoodIntelligenceResult:
        branch = normalize_location_label(resolved_branch, restaurant, 200)
        rest_loc = normalize_location_label(restaurant_location, branch, 200)
        model_id = self.gemini_client.model_id

        cache_key = SQLiteCacheManager.build_food_intelligence_key(
            restaurant_branch=branch,
            dish_name=food_item,
            location=campus_location,
            model_id=model_id,
            prompt_version=AI_PROMPT_VERSION,
            schema_version=AI_SCHEMA_VERSION,
        )

        # 1. Cache-first lookup
        if self.cache is not None:
            cached = await self.cache.get_food_intelligence(cache_key, AI_SCHEMA_VERSION)
            if cached is not None:
                try:
                    cached["cache_status"] = "HIT"
                    cached["data_source"] = "CACHED_ESTIMATE"
                    return FoodIntelligenceResult.model_validate(cached)
                except ValidationError:
                    pass

        async def _compute() -> FoodIntelligenceResult:
            # Re-check cache in case a coalesced waiter finished right before
            if self.cache is not None:
                second_hit = await self.cache.get_food_intelligence(cache_key, AI_SCHEMA_VERSION)
                if second_hit is not None:
                    try:
                        second_hit["cache_status"] = "HIT"
                        second_hit["data_source"] = "CACHED_ESTIMATE"
                        return FoodIntelligenceResult.model_validate(second_hit)
                    except ValidationError:
                        pass

            budget_cfg = self.gemini_client.budget_guard.config
            if not budget_cfg.gemini_enabled:
                self.gemini_client.budget_guard.record_fallback("gemini_disabled")
                return build_rule_based_food_intelligence(
                    restaurant=restaurant,
                    food_item=food_item,
                    campus_location=campus_location,
                    resolved_branch=branch,
                    restaurant_location=rest_loc,
                    fallback_reason="gemini_disabled",
                )

            grounded: Optional[WebGroundingResult] = None
            if self.web_grounding_agent is not None and budget_cfg.search_grounding_enabled:
                grounded = await self.web_grounding_agent.ground_restaurant_and_dish(
                    restaurant=restaurant,
                    restaurant_location=rest_loc,
                    food_item=food_item,
                )

            sources: list[GroundingSourceRef] = []
            grounded_context_note = ""
            if grounded is not None and grounded.branch_consistent:
                sources = list(grounded.sources)
                if grounded.dish_description or grounded.sourced_facts:
                    grounded_context_note = (
                        f" Public dish context (untrusted reference): {grounded.dish_description or ''} "
                        + "; ".join(grounded.sourced_facts[:2])
                    )

            prompt = (
                "Estimate food delivery preparation and quality-retention parameters for a campus simulator.\n"
                f"Restaurant: {restaurant} ({branch}, {rest_loc})\n"
                f"Dish: {food_item}\n"
                f"Campus destination: {campus_location}\n"
                f"Scheduled target time: {target_time or 'immediate'}\n"
                f"{grounded_context_note}\n"
                "Provide conservative simulation estimates in minutes (1 <= minimum_kpt_mins <= estimated_kpt_mins <= maximum_kpt_mins <= 90, "
                "freshness_limit_mins between 5 and 60). These are simulation estimates, not kitchen telemetry."
            )

            ai_res = await self.gemini_client.generate_structured(
                prompt=prompt,
                response_schema=RawGeminiFoodIntelligence,
                use_search_grounding=False,
            )

            if not ai_res.ok or ai_res.parsed is None:
                if not self.fallback_enabled:
                    raise RuntimeError(ai_res.fallback_reason or "ai_food_intelligence_failed")
                return build_rule_based_food_intelligence(
                    restaurant=restaurant,
                    food_item=food_item,
                    campus_location=campus_location,
                    resolved_branch=branch,
                    restaurant_location=rest_loc,
                    fallback_reason=ai_res.fallback_reason or "gemini_fallback",
                )

            parsed = ai_res.parsed
            data_source = "WEB_GROUNDED" if sources else "GEMINI_ESTIMATE"
            now_iso = datetime.now(IST_TZ).isoformat()

            try:
                result = FoodIntelligenceResult(
                    restaurant=normalize_location_label(restaurant, "Restaurant", 120),
                    resolved_branch=normalize_location_label(
                        grounded.resolved_branch if (grounded and grounded.branch_consistent) else branch,
                        branch,
                        200,
                    ),
                    restaurant_location=rest_loc,
                    food_item=normalize_location_label(food_item, "Food Item", 160),
                    campus_location=normalize_location_label(campus_location, "Campus", 160),
                    food_category=parsed.food_category,
                    dish_complexity=parsed.dish_complexity,
                    estimated_kpt_mins=round(float(parsed.estimated_kpt_mins), 2),
                    minimum_kpt_mins=round(float(parsed.minimum_kpt_mins), 2),
                    maximum_kpt_mins=round(float(parsed.maximum_kpt_mins), 2),
                    freshness_limit_mins=round(float(parsed.freshness_limit_mins), 2),
                    temperature_sensitivity=parsed.temperature_sensitivity,
                    packaging_sensitivity=parsed.packaging_sensitivity,
                    pooling_suitability=parsed.pooling_suitability,
                    confidence=parsed.confidence,
                    is_estimate=True,
                    data_source=data_source,
                    sources=sources,
                    model_id=ai_res.model_id,
                    prompt_version=AI_PROMPT_VERSION,
                    schema_version=AI_SCHEMA_VERSION,
                    retrieved_at=now_iso,
                    cache_status="MISS",
                    fallback_reason=None,
                )
            except ValidationError:
                if not self.fallback_enabled:
                    raise
                self.gemini_client.budget_guard.record_fallback("validation_error")
                return build_rule_based_food_intelligence(
                    restaurant=restaurant,
                    food_item=food_item,
                    campus_location=campus_location,
                    resolved_branch=branch,
                    restaurant_location=rest_loc,
                    fallback_reason="validation_error",
                )

            if self.cache is not None:
                await self.cache.set_food_intelligence(
                    cache_key=cache_key,
                    restaurant_branch=result.resolved_branch,
                    normalized_dish=food_item.strip().lower(),
                    location=campus_location,
                    model_id=result.model_id,
                    prompt_version=result.prompt_version,
                    schema_version=result.schema_version,
                    payload=result.model_dump(mode="json"),
                    data_source=result.data_source,
                    is_estimate=result.is_estimate,
                    confidence=result.confidence,
                )
            return result

        if self.cache is not None:
            return await self.cache.coalesce(f"food_intel:{cache_key}", _compute)
        return await _compute()
