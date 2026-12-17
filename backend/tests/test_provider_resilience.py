from __future__ import annotations

import asyncio

import httpx

import main as main_module


def test_provider_outages_never_crash_server_and_never_fabricate_coords(client):
    orig_geo_client = main_module.geocoder._client
    orig_geo_ext = main_module.geocoder._external_client
    orig_route_client = main_module.routing_provider._client
    orig_route_ext = main_module.routing_provider._external_client

    failing_http = httpx.AsyncClient(
        transport=httpx.MockTransport(lambda req: httpx.Response(503, json={"error": "upstream unavailable"}))
    )
    main_module.geocoder._client = failing_http
    main_module.geocoder._external_client = True
    main_module.routing_provider._client = failing_http
    main_module.routing_provider._external_client = True

    try:
        # Uncached restaurant when Nominatim returns 503 fails honestly (503) instead of inventing coordinates
        r_fail = client.post(
            "/orders/create",
            json={
                "restaurant": "Nonexistent Remote Kitchen XYZ",
                "food_item": "Chicken Dum Biryani",
                "location": "Hostel Gate 2",
                "target_time": None,
            },
        )
        assert r_fail.status_code == 503
        assert "detail" in r_fail.json()

        # Server remains completely healthy and responsive afterward
        r_health = client.get("/health")
        assert r_health.status_code == 200
        assert r_health.json()["status"] == "ok"

        # Optional weather/traffic status & unavailable telemetry respond cleanly without crashes
        r_env = client.get("/environment/status")
        assert r_env.status_code == 200
        r_traf = client.get("/environment/traffic?lat=17.52&lon=78.63")
        assert r_traf.status_code == 200
        assert r_traf.json()["data_source"] == "UNAVAILABLE"
    finally:
        main_module.geocoder._client = orig_geo_client
        main_module.geocoder._external_client = orig_geo_ext
        main_module.routing_provider._client = orig_route_client
        main_module.routing_provider._external_client = orig_route_ext
        asyncio.run(failing_http.aclose())
