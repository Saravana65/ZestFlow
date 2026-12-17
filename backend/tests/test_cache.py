from __future__ import annotations

import asyncio

import pytest

from database.cache import SQLiteCacheManager


@pytest.mark.asyncio
async def test_cache_hit_miss_update_and_stats(tmp_path):
    cache = SQLiteCacheManager(
        db_path=tmp_path / "cache.db",
        geocoding_ttl_seconds=3600,
        route_ttl_seconds=3600,
        matrix_ttl_seconds=3600,
    )
    await cache.initialize()

    assert await cache.get_geocoding("mehfil") is None
    await cache.set_geocoding("mehfil", "mehfil biryani", {"lat": 17.5, "lon": 78.6})
    hit = await cache.get_geocoding("mehfil")
    assert hit == {"lat": 17.5, "lon": 78.6}

    # Update existing record
    await cache.set_geocoding("mehfil", "mehfil biryani", {"lat": 17.51, "lon": 78.62})
    updated = await cache.get_geocoding("mehfil")
    assert updated == {"lat": 17.51, "lon": 78.62}

    await cache.set_route("r1", "a->b", {"distance_meters": 1200})
    assert await cache.get_route("r1") == {"distance_meters": 1200}

    await cache.set_matrix("m1", "matrix", {"durations_seconds": [[0.0, 60.0]]})
    assert await cache.get_matrix("m1") == {"durations_seconds": [[0.0, 60.0]]}

    stats = await cache.get_stats()
    assert stats["hits"] == 4
    assert stats["misses"] == 1
    assert stats["entries"] == {"geocoding": 1, "route": 1, "matrix": 1}
    await cache.close()


@pytest.mark.asyncio
async def test_cache_expiration_and_purge(tmp_path):
    cache = SQLiteCacheManager(db_path=tmp_path / "exp.db", geocoding_ttl_seconds=0)
    await cache.initialize()

    await cache.set_geocoding("expired_key", "old query", {"lat": 17.5, "lon": 78.6}, ttl_seconds=0)
    await asyncio.sleep(0.05)
    assert await cache.get_geocoding("expired_key") is None

    stats = await cache.get_stats()
    assert stats["expirations"] == 1
    assert stats["entries"]["geocoding"] == 0
    await cache.close()


@pytest.mark.asyncio
async def test_duplicate_concurrent_request_coalescing(tmp_path):
    cache = SQLiteCacheManager(db_path=tmp_path / "coalesce.db")
    await cache.initialize()
    calls = 0

    async def expensive_call():
        nonlocal calls
        calls += 1
        await asyncio.sleep(0.05)
        return {"value": 42}

    results = await asyncio.gather(
        *[cache.coalesce("same_key", expensive_call) for _ in range(5)]
    )
    assert calls == 1
    assert all(r == {"value": 42} for r in results)
    stats = await cache.get_stats()
    assert stats["deduplicated"] == 4
    await cache.close()
