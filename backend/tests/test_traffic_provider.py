from __future__ import annotations

import httpx
import pytest

from agents.traffic_provider import TomTomTrafficProvider, TrafficAPIBudgetGuard
from database.cache import SQLiteCacheManager


@pytest.mark.asyncio
async def test_tomtom_valid_response_caching_and_error_fallbacks(tmp_path):
    cache = SQLiteCacheManager(db_path=tmp_path / "tt_cache.db")
    await cache.initialize()

    calls = {"n": 0}

    def _handler(request: httpx.Request) -> httpx.Response:
        calls["n"] += 1
        key = request.url.params.get("key")
        if key == "bad-key":
            return httpx.Response(403, json={"error": "Forbidden"})
        if key == "rate-key":
            return httpx.Response(429, json={"error": "Too Many Requests"})
        return httpx.Response(
            200,
            json={
                "flowSegmentData": {
                    "frc": "FRC2",
                    "currentSpeed": 20.0,
                    "freeFlowSpeed": 40.0,
                    "currentTravelTime": 90,
                    "freeFlowTravelTime": 45,
                    "confidence": 0.9,
                    "roadClosure": False,
                    "coordinates": {
                        "coordinate": [
                            {"latitude": 17.5165, "longitude": 78.6272},
                            {"latitude": 17.5230, "longitude": 78.6338},
                        ]
                    },
                }
            },
        )

    client = httpx.AsyncClient(transport=httpx.MockTransport(_handler))
    try:
        # Missing API key falls back safely
        missing = TomTomTrafficProvider(api_key="", cache=cache, client=client)
        seg_m, reason_m = await missing.get_flow_segment(17.5165, 78.6272)
        assert seg_m is None
        assert reason_m == "missing_tomtom_api_key"

        # Valid key populates live response then hits SQLite cache
        guard = TrafficAPIBudgetGuard(enabled=True, max_requests_per_day=5)
        provider = TomTomTrafficProvider(
            api_key="secret-demo-key", cache=cache, budget_guard=guard, client=client
        )
        seg1, err1 = await provider.get_flow_segment(17.5165, 78.6272)
        assert err1 is None and seg1 is not None
        assert seg1.current_speed_kmh == 20.0
        assert seg1.free_flow_speed_kmh == 40.0
        assert seg1.data_source == "LIVE_TRAFFIC"

        seg2, _ = await provider.get_flow_segment(17.5165, 78.6272)
        assert seg2 is not None
        assert seg2.cache_status == "HIT"
        assert seg2.data_source == "CACHED_TRAFFIC"
        assert calls["n"] == 1

        # Quota protection blocks calls beyond daily cap
        for i in range(6):
            await provider.get_flow_segment(17.6 + i * 0.05, 78.7)
        assert guard.stats.last_fallback_reason == "daily_quota_exhausted"

        # Invalid API key + circuit breaker triggers safely without leaking key
        bad_guard = TrafficAPIBudgetGuard(enabled=True, circuit_breaker_failures=2)
        bad_p = TomTomTrafficProvider(api_key="bad-key", budget_guard=bad_guard, client=client)
        s_bad, r_bad = await bad_p.get_flow_segment(17.7, 78.8)
        assert s_bad is None and r_bad == "invalid_tomtom_api_key"
        await bad_p.get_flow_segment(17.7, 78.8)
        _, r_cb = await bad_p.get_flow_segment(17.7, 78.8)
        assert r_cb == "circuit_breaker_open"
    finally:
        await client.aclose()
        await cache.close()
