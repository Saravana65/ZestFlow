from __future__ import annotations

import asyncio
import time

import httpx
import pytest

from agents.geocoding import (
    AmbiguousLocationError,
    GeocodingProviderError,
    InvalidLocationInputError,
    LocationNotFoundError,
    NominatimGeocoder,
)
from database.cache import SQLiteCacheManager


@pytest.mark.asyncio
async def test_restaurant_and_campus_geocoding_with_cache(tmp_path):
    cache = SQLiteCacheManager(db_path=tmp_path / "geo.db")
    await cache.initialize()

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json=[
                {
                    "lat": "17.4485",
                    "lon": "78.3908",
                    "display_name": "Mehfil Biryani, Madhapur, Hyderabad, Telangana, India",
                    "osm_type": "node",
                    "osm_id": 5511,
                    "importance": 0.78,
                }
            ],
        )

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    geocoder = NominatimGeocoder(
        cache=cache,
        user_agent="ZestFlow-Test",
        rate_limit_seconds=1.0,
        http_client=client,
    )

    res1 = await geocoder.geocode("Mehfil Biryani")
    assert res1.cache_status == "MISS"
    assert res1.data_source == "nominatim"
    assert res1.osm_id == "node/5511"
    assert res1.lat == 17.4485 and res1.lon == 78.3908
    assert "+05:30" in res1.retrieved_at

    # Second call hits SQLite cache without HTTP
    res2 = await geocoder.geocode("Mehfil Biryani")
    assert res2.cache_status == "HIT"
    assert geocoder.external_request_count == 1

    # Campus gate resolution
    gate = await geocoder.geocode("Hostel Gate 2", is_campus_destination=True)
    assert gate.data_source == "campus_gate_registry"
    assert gate.lat == 17.5230

    await client.aclose()
    await cache.close()


@pytest.mark.asyncio
async def test_branch_identification_unknown_and_ambiguous(tmp_path):
    cache = SQLiteCacheManager(db_path=tmp_path / "ambig.db")
    await cache.initialize()

    def handler(request: httpx.Request) -> httpx.Response:
        q = (request.url.params.get("q") or "").lower()
        if "unknown_place_xyz" in q:
            return httpx.Response(200, json=[])
        if "narayanguda" in q:
            return httpx.Response(
                200,
                json=[
                    {
                        "lat": "17.4900",
                        "lon": "78.6000",
                        "display_name": "Mehfil Biryani, Keesara, Hyderabad",
                        "importance": 0.7,
                    },
                    {
                        "lat": "17.3984",
                        "lon": "78.4895",
                        "display_name": "Mehfil Biryani, Narayanguda, Hyderabad",
                        "importance": 0.7,
                    },
                ],
            )
        # Ambiguous: two far-apart unrelated locations with equal score
        return httpx.Response(
            200,
            json=[
                {
                    "lat": "17.3850",
                    "lon": "78.4867",
                    "display_name": "Central Plaza, City A, India",
                    "importance": 0.6,
                },
                {
                    "lat": "18.5204",
                    "lon": "73.8567",
                    "display_name": "Central Plaza, City B, India",
                    "importance": 0.6,
                },
            ],
        )

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    geocoder = NominatimGeocoder(
        cache=cache,
        user_agent="ZestFlow-Test",
        rate_limit_seconds=1.0,
        http_client=client,
    )

    branch = await geocoder.geocode("Mehfil Biryani Narayanguda", use_campus_bias=False)
    assert branch.lat == 17.3984

    await asyncio.sleep(1.05)
    with pytest.raises(LocationNotFoundError):
        await geocoder.geocode("unknown_place_xyz")

    await asyncio.sleep(1.05)
    with pytest.raises(AmbiguousLocationError) as exc_info:
        await geocoder.geocode("Central Plaza", use_campus_bias=False)
    assert len(exc_info.value.candidates) == 2

    with pytest.raises(InvalidLocationInputError):
        await geocoder.geocode("   ")

    await client.aclose()
    await cache.close()


@pytest.mark.asyncio
async def test_nominatim_rate_limiting_and_user_agent_policy(tmp_path):
    cache = SQLiteCacheManager(db_path=tmp_path / "ratelimit.db")
    await cache.initialize()

    timestamps: list[float] = []

    def handler(request: httpx.Request) -> httpx.Response:
        timestamps.append(time.monotonic())
        return httpx.Response(
            200,
            json=[
                {
                    "lat": "17.5100",
                    "lon": "78.6200",
                    "display_name": "Test Spot, Hyderabad, India",
                    "importance": 0.8,
                }
            ],
        )

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    geocoder = NominatimGeocoder(
        cache=cache,
        user_agent="ZestFlow-RateTest",
        rate_limit_seconds=1.0,
        http_client=client,
    )

    await geocoder.geocode("Spot One")
    await geocoder.geocode("Spot Two")
    assert len(timestamps) == 2
    assert (timestamps[1] - timestamps[0]) >= 0.95

    bad_geocoder = NominatimGeocoder(cache=cache, user_agent="", http_client=client)
    with pytest.raises(GeocodingProviderError):
        await bad_geocoder.geocode("Spot Three")

    await client.aclose()
    await cache.close()
