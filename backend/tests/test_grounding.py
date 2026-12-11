from __future__ import annotations

import httpx
import pytest

from agents.geocoding import NominatimGeocoder
from agents.grounding import AutonomousGroundingAgent
from agents.routing_provider import OSRMRoutingProvider, RoutingProviderError
from database.cache import SQLiteCacheManager
from sim.state_machine import SimulationEngine
from tests.test_phase1 import assert_snapshot_valid


@pytest.mark.asyncio
async def test_full_grounding_pipeline_and_engine_movement(tmp_path):
    cache = SQLiteCacheManager(db_path=tmp_path / "grounding.db")
    await cache.initialize()

    def handler(request: httpx.Request) -> httpx.Response:
        url = str(request.url)
        if "nominatim" in url:
            return httpx.Response(
                200,
                json=[
                    {
                        "lat": "17.5165",
                        "lon": "78.6272",
                        "display_name": "Mehfil Biryani, Keesara, Hyderabad",
                        "osm_type": "node",
                        "osm_id": 777,
                        "importance": 0.85,
                    }
                ],
            )
        return httpx.Response(
            200,
            json={
                "code": "Ok",
                "waypoints": [
                    {"location": [78.6272, 17.5165]},
                    {"location": [78.6338, 17.5230]},
                ],
                "routes": [
                    {
                        "distance": 1200.0,
                        "duration": 180.0,
                        "geometry": {
                            "type": "LineString",
                            "coordinates": [
                                [78.6272, 17.5165],
                                [78.6305, 17.5198],
                                [78.6338, 17.5230],
                            ],
                        },
                        "legs": [
                            {
                                "annotation": {
                                    "distance": [600.0, 600.0],
                                    "duration": [90.0, 90.0],
                                },
                                "steps": [{"name": "Keesara Rd"}, {"name": "Hostel Rd"}],
                            }
                        ],
                    }
                ],
            },
        )

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    geocoder = NominatimGeocoder(cache=cache, user_agent="ZestFlow-Test", http_client=client)
    router = OSRMRoutingProvider(cache=cache, http_client=client)
    agent = AutonomousGroundingAgent(geocoder=geocoder, routing_provider=router, offline_demo_mode=False)

    grounded = await agent.ground_order(
        restaurant="Mehfil Biryani",
        food_item="Chicken Dum Biryani",
        location="Hostel Gate 2",
    )
    assert grounded.is_estimate is True
    assert grounded.is_offline_demo is False
    assert grounded.distance_meters == 1200.0
    assert grounded.duration_seconds == 180.0
    assert len(grounded.route_coords) == 3
    assert len(grounded.segment_distances_m) == 2
    assert len(grounded.segment_durations_s) == 2

    engine = SimulationEngine(time_scale=60.0, demo_mode=False)
    order = await engine.create_order(
        restaurant=grounded.restaurant,
        food_item=grounded.food_item,
        location=grounded.location,
        route_coords=grounded.route_coords,
        segment_distances_m=grounded.segment_distances_m,
        segment_durations_s=grounded.segment_durations_s,
        kpt_mins=1.0,
        freshness_limit_mins=grounded.estimated_freshness_limit_mins,
    )
    assert order["live_pulse_score"] is None
    assert order["review_tags"] == []

    # Step 1 min -> rider finishes KPT & enters OUT_FOR_DELIVERY
    await engine.step(1.0)
    await engine.step(1.0)
    snap = engine.get_snapshot()
    assert_snapshot_valid(snap)

    await client.aclose()
    await cache.close()


@pytest.mark.asyncio
async def test_offline_demo_mode_explicit_vs_live_failure(tmp_path):
    cache = SQLiteCacheManager(db_path=tmp_path / "offline.db")
    await cache.initialize()

    def failing_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(503, text="Down")

    client = httpx.AsyncClient(transport=httpx.MockTransport(failing_handler))
    geocoder = NominatimGeocoder(cache=cache, user_agent="ZestFlow-Test", max_retries=0, http_client=client)
    router = OSRMRoutingProvider(cache=cache, max_retries=0, http_client=client)

    # Live mode must fail loudly instead of fabricating coordinates
    live_agent = AutonomousGroundingAgent(geocoder=geocoder, routing_provider=router, offline_demo_mode=False)
    with pytest.raises(Exception):
        await live_agent.ground_order("Mehfil Biryani", "Biryani", "Hostel Gate 2")

    # Explicit offline demo mode uses clearly labeled fixtures
    demo_agent = AutonomousGroundingAgent(geocoder=geocoder, routing_provider=router, offline_demo_mode=True)
    demo_res = await demo_agent.ground_order("Mehfil Biryani", "Biryani", "Hostel Gate 2")
    assert demo_res.is_offline_demo is True
    assert demo_res.restaurant_geocoding.data_source == "offline_demo_fixture"
    assert len(demo_res.route_coords) >= 2

    # Unreachable route raises RoutingProviderError when offline_demo_mode=False
    with pytest.raises(RoutingProviderError):
        await router.get_route([[17.5, 78.6], [17.52, 78.63]])

    await client.aclose()
    await cache.close()
