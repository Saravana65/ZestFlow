from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from datetime import datetime
import time
from typing import Any, Optional

import httpx

from config import IST_TZ
from database.cache import SQLiteCacheManager
from models.environment import TomTomFlowSegment, TomTomIncident


@dataclass
class TrafficBudgetStats:
    requests_allowed: int = 0
    requests_blocked: int = 0
    requests_today: int = 0
    requests_month: int = 0
    consecutive_failures: int = 0
    circuit_open_until: float = 0.0
    last_fallback_reason: Optional[str] = None
    fallback_counts: dict[str, int] = field(default_factory=dict)


class TrafficAPIBudgetGuard:
    """Enforces daily/monthly request caps, bounded concurrency, and circuit breaking for TomTom."""

    def __init__(
        self,
        enabled: bool = False,
        incidents_enabled: bool = False,
        max_requests_per_day: int = 200,
        max_requests_per_month: int = 2500,
        max_concurrent_requests: int = 2,
        allow_paid_usage: bool = False,
        circuit_breaker_failures: int = 3,
        circuit_breaker_cooldown_seconds: float = 120.0,
    ) -> None:
        self.enabled = enabled
        self.incidents_enabled = incidents_enabled
        self.max_requests_per_day = max(1, int(max_requests_per_day))
        self.max_requests_per_month = max(1, int(max_requests_per_month))
        self.max_concurrent_requests = max(1, int(max_concurrent_requests))
        self.allow_paid_usage = allow_paid_usage
        self.circuit_breaker_failures = circuit_breaker_failures
        self.circuit_breaker_cooldown_seconds = circuit_breaker_cooldown_seconds

        self._lock = asyncio.Lock()
        self._semaphore = asyncio.Semaphore(self.max_concurrent_requests)
        now = datetime.now(IST_TZ)
        self._day_key = now.strftime("%Y-%m-%d")
        self._month_key = now.strftime("%Y-%m")
        self.stats = TrafficBudgetStats()

    @property
    def semaphore(self) -> asyncio.Semaphore:
        return self._semaphore

    def record_fallback(self, reason: str) -> None:
        self.stats.last_fallback_reason = reason
        self.stats.fallback_counts[reason] = self.stats.fallback_counts.get(reason, 0) + 1

    async def check_and_reserve(self) -> tuple[bool, Optional[str]]:
        if not self.enabled:
            self.record_fallback("tomtom_disabled")
            return False, "tomtom_disabled"

        now_dt = datetime.now(IST_TZ)
        day_k = now_dt.strftime("%Y-%m-%d")
        month_k = now_dt.strftime("%Y-%m")
        now_mono = time.monotonic()

        async with self._lock:
            if day_k != self._day_key:
                self._day_key = day_k
                self.stats.requests_today = 0
            if month_k != self._month_key:
                self._month_key = month_k
                self.stats.requests_month = 0

            if self.stats.circuit_open_until > now_mono:
                self.stats.requests_blocked += 1
                self.record_fallback("circuit_breaker_open")
                return False, "circuit_breaker_open"

            if self.stats.requests_today >= self.max_requests_per_day:
                self.stats.requests_blocked += 1
                self.record_fallback("daily_quota_exhausted")
                return False, "daily_quota_exhausted"

            if not self.allow_paid_usage and self.stats.requests_month >= self.max_requests_per_month:
                self.stats.requests_blocked += 1
                self.record_fallback("monthly_quota_exhausted")
                return False, "monthly_quota_exhausted"

            self.stats.requests_today += 1
            self.stats.requests_month += 1
            self.stats.requests_allowed += 1
            return True, None

    async def record_success(self) -> None:
        async with self._lock:
            self.stats.consecutive_failures = 0
            self.stats.circuit_open_until = 0.0

    async def record_failure(self, reason: str) -> None:
        async with self._lock:
            self.stats.consecutive_failures += 1
            self.record_fallback(reason)
            if self.stats.consecutive_failures >= self.circuit_breaker_failures:
                self.stats.circuit_open_until = time.monotonic() + self.circuit_breaker_cooldown_seconds


class TomTomTrafficProvider:
    """
    Async client for TomTom Traffic Flow Segment Data API v4 and optional Incidents API v5.
    Uses short-lived caching, request coalescing, strict key redaction, and safe fallbacks.
    """

    def __init__(
        self,
        api_key: str = "",
        base_url: str = "https://api.tomtom.com",
        cache: Optional[SQLiteCacheManager] = None,
        budget_guard: Optional[TrafficAPIBudgetGuard] = None,
        timeout_seconds: float = 10.0,
        refresh_seconds: int = 120,
        client: Optional[httpx.AsyncClient] = None,
    ) -> None:
        self._api_key = (api_key or "").strip()
        self.base_url = (base_url or "https://api.tomtom.com").rstrip("/")
        self.cache = cache
        self.budget_guard = budget_guard or TrafficAPIBudgetGuard(enabled=False)
        self.timeout_seconds = max(1.0, float(timeout_seconds))
        self.refresh_seconds = max(15, int(refresh_seconds))
        self._client = client
        self._external_client = client is not None

    @property
    def has_api_key(self) -> bool:
        return bool(self._api_key)

    def _get_client(self) -> httpx.AsyncClient:
        if self._client is None:
            self._client = httpx.AsyncClient(timeout=self.timeout_seconds)
        return self._client

    async def aclose(self) -> None:
        if self._client is not None and not self._external_client:
            await self._client.aclose()
            self._client = None

    @staticmethod
    def _coord_cache_key(lat: float, lon: float) -> str:
        # Spatial grid quantization (~110m precision) enables sharing across overlapping routes
        return f"tt_flow:{round(lat, 3):.3f},{round(lon, 3):.3f}"

    async def get_flow_segment(
        self,
        lat: float,
        lon: float,
    ) -> tuple[Optional[TomTomFlowSegment], Optional[str]]:
        """
        Fetch flowSegmentData for (lat, lon). Returns (segment, reason_if_unavailable).
        Never logs or returns API keys.
        """
        cache_key = self._coord_cache_key(lat, lon)
        if self.cache is not None:
            cached = await self.cache.get_environment(cache_key)
            if cached is not None:
                try:
                    seg = TomTomFlowSegment.model_validate(cached)
                    return seg.model_copy(
                        update={"data_source": "CACHED_TRAFFIC", "cache_status": "HIT"}
                    ), None
                except Exception:
                    pass

        if not self.has_api_key:
            self.budget_guard.record_fallback("missing_tomtom_api_key")
            return None, "missing_tomtom_api_key"

        async def _fetch() -> tuple[Optional[TomTomFlowSegment], Optional[str]]:
            if self.cache is not None:
                second = await self.cache.get_environment(cache_key)
                if second is not None:
                    try:
                        seg = TomTomFlowSegment.model_validate(second)
                        return seg.model_copy(
                            update={"data_source": "CACHED_TRAFFIC", "cache_status": "HIT"}
                        ), None
                    except Exception:
                        pass

            allowed, deny_reason = await self.budget_guard.check_and_reserve()
            if not allowed:
                return None, deny_reason

            url = f"{self.base_url}/traffic/services/4/flowSegmentData/absolute/10/json"
            params = {
                "point": f"{lat:.6f},{lon:.6f}",
                "unit": "KMPH",
                "openLr": "false",
                "key": self._api_key,
            }
            client = self._get_client()
            now_iso = datetime.now(IST_TZ).isoformat()
            async with self.budget_guard.semaphore:
                try:
                    resp = await client.get(url, params=params, timeout=self.timeout_seconds)
                    if resp.status_code in (401, 403):
                        await self.budget_guard.record_failure("invalid_tomtom_api_key")
                        return None, "invalid_tomtom_api_key"
                    if resp.status_code == 429:
                        await self.budget_guard.record_failure("tomtom_rate_limited")
                        return None, "tomtom_rate_limited"
                    if resp.status_code != 200:
                        await self.budget_guard.record_failure(f"tomtom_http_{resp.status_code}")
                        return None, f"tomtom_http_{resp.status_code}"

                    data: dict[str, Any] = resp.json()
                    flow = data.get("flowSegmentData")
                    if not isinstance(flow, dict):
                        await self.budget_guard.record_failure("invalid_tomtom_payload")
                        return None, "invalid_tomtom_payload"

                    raw_coords = (flow.get("coordinates") or {}).get("coordinate") or []
                    coords = [
                        [round(float(pt["latitude"]), 6), round(float(pt["longitude"]), 6)]
                        for pt in raw_coords
                        if isinstance(pt, dict) and "latitude" in pt and "longitude" in pt
                    ]

                    seg = TomTomFlowSegment(
                        query_lat=round(lat, 6),
                        query_lon=round(lon, 6),
                        frc=str(flow.get("frc", "UNKNOWN")),
                        current_speed_kmh=max(0.0, float(flow.get("currentSpeed", 0.0))),
                        free_flow_speed_kmh=max(0.0, float(flow.get("freeFlowSpeed", 0.0))),
                        current_travel_time_s=max(0.0, float(flow.get("currentTravelTime", 0.0))),
                        free_flow_travel_time_s=max(0.0, float(flow.get("freeFlowTravelTime", 0.0))),
                        confidence=max(0.0, min(1.0, float(flow.get("confidence", 0.0)))),
                        road_closure=bool(flow.get("roadClosure", False)),
                        coordinates=coords,
                        retrieved_at=now_iso,
                        data_source="LIVE_TRAFFIC",
                        cache_status="MISS",
                    )
                    await self.budget_guard.record_success()
                    if self.cache is not None:
                        await self.cache.set_environment(
                            cache_key=cache_key,
                            provider="tomtom",
                            payload=seg.model_dump(mode="json"),
                            ttl_seconds=self.refresh_seconds,
                        )
                    return seg, None
                except httpx.TimeoutException:
                    await self.budget_guard.record_failure("tomtom_timeout")
                    return None, "tomtom_timeout"
                except Exception:
                    await self.budget_guard.record_failure("tomtom_request_error")
                    return None, "tomtom_request_error"

        if self.cache is not None:
            return await self.cache.coalesce(f"env:{cache_key}", _fetch)
        return await _fetch()

    async def get_incidents_in_bbox(
        self,
        min_lat: float,
        min_lon: float,
        max_lat: float,
        max_lon: float,
    ) -> list[TomTomIncident]:
        """Optional TomTom Traffic Incidents v5 query when explicitly permitted."""
        if not (self.budget_guard.enabled and self.budget_guard.incidents_enabled and self.has_api_key):
            return []

        bbox_key = f"tt_inc:{round(min_lat, 2)},{round(min_lon, 2)},{round(max_lat, 2)},{round(max_lon, 2)}"
        if self.cache is not None:
            cached = await self.cache.get_environment(bbox_key)
            if cached and isinstance(cached.get("incidents"), list):
                return [TomTomIncident.model_validate(i) for i in cached["incidents"]]

        allowed, _ = await self.budget_guard.check_and_reserve()
        if not allowed:
            return []

        url = f"{self.base_url}/traffic/services/5/incidentDetails"
        params = {
            "bbox": f"{min_lon:.5f},{min_lat:.5f},{max_lon:.5f},{max_lat:.5f}",
            "timeValidityFilter": "present",
            "key": self._api_key,
        }
        client = self._get_client()
        now_iso = datetime.now(IST_TZ).isoformat()
        incidents: list[TomTomIncident] = []
        async with self.budget_guard.semaphore:
            try:
                resp = await client.get(url, params=params, timeout=self.timeout_seconds)
                if resp.status_code != 200:
                    await self.budget_guard.record_failure(f"tomtom_inc_http_{resp.status_code}")
                    return []
                payload = resp.json()
                for item in payload.get("incidents", []):
                    props = item.get("properties") or {}
                    geom = item.get("geometry") or {}
                    raw_coords = geom.get("coordinates") or []
                    coords: list[list[float]] = []
                    if raw_coords and isinstance(raw_coords[0], (int, float)):
                        coords = [[float(raw_coords[1]), float(raw_coords[0])]]
                    elif raw_coords and isinstance(raw_coords[0], list):
                        coords = [
                            [float(pt[1]), float(pt[0])]
                            for pt in raw_coords
                            if isinstance(pt, list) and len(pt) >= 2
                        ]
                    events = props.get("events") or []
                    desc = events[0].get("description", "") if events else ""
                    incidents.append(
                        TomTomIncident(
                            incident_id=str(props.get("id", f"INC_{len(incidents)}")),
                            category=str(props.get("iconCategory", "UNKNOWN")),
                            severity=min(4, max(0, int(props.get("magnitudeOfDelay", 1)))),
                            description=str(desc)[:240],
                            road_closed=bool(props.get("iconCategory") == 8),
                            coordinates=coords,
                            start_time=props.get("startTime"),
                            end_time=props.get("endTime"),
                            retrieved_at=now_iso,
                            data_source="LIVE_TRAFFIC",
                        )
                    )
                await self.budget_guard.record_success()
                if self.cache is not None:
                    await self.cache.set_environment(
                        cache_key=bbox_key,
                        provider="tomtom_incidents",
                        payload={"incidents": [i.model_dump(mode="json") for i in incidents]},
                        ttl_seconds=self.refresh_seconds,
                    )
                return incidents
            except Exception:
                await self.budget_guard.record_failure("tomtom_incidents_error")
                return []
