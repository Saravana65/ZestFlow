"""Phase 12 regression tests for Ingress /api prefix routing and 16-step customer lifecycle."""

from __future__ import annotations

from fastapi.testclient import TestClient

import main


def test_api_prefix_stripping_preserves_direct_and_ingress_routes():
    client = TestClient(main.app)
    r_direct = client.get("/restaurants")
    r_api = client.get("/api/restaurants")
    assert r_direct.status_code == 200
    assert r_api.status_code == 200
    assert r_direct.json()["restaurants"][0]["restaurant_id"] == r_api.json()["restaurants"][0]["restaurant_id"]

    r_health_api = client.get("/api/des/health")
    assert r_health_api.status_code == 200
    assert r_health_api.json()["api_status"] == "ok"


def test_complete_customer_lifecycle_idempotency_pooling_and_cancellation():
    client = TestClient(main.app)
    login = client.post(
        "/api/auth/login",
        json={"email": "customer@zestflow.local", "password": "CustDev#2026"},
    )
    assert login.status_code == 200
    tok = login.json()["access_token"]
    hdr = {"Authorization": f"Bearer {tok}"}

    # 1. Create first order (single order -> Hungarian allocation)
    r1 = client.post(
        "/api/orders/lifecycle/create",
        json={
            "restaurant_id": "REST_MEHFIL",
            "destination_lat": 17.5230,
            "destination_lon": 78.6338,
            "idempotency_key": "p12-idem-1",
        },
        headers=hdr,
    )
    assert r1.status_code == 200, r1.text
    o1 = r1.json()
    assert o1["simulated"] is True
    assert o1["status"] == "ALLOCATED"
    assert o1["assigned_rider_id"] is not None
    assert o1["freshness_score"] > 0.0
    assert o1["route_distance_km"] > 0.0

    # Idempotency check returns exact same order_id
    r1_dup = client.post(
        "/api/orders/lifecycle/create",
        json={
            "restaurant_id": "REST_MEHFIL",
            "destination_lat": 17.5230,
            "destination_lon": 78.6338,
            "idempotency_key": "p12-idem-1",
        },
        headers=hdr,
    )
    assert r1_dup.status_code == 200
    assert r1_dup.json()["order_id"] == o1["order_id"]

    # 2. Second active order -> DBSCAN + OR-Tools batching eligible
    r2 = client.post(
        "/api/orders/lifecycle/create",
        json={
            "restaurant_id": "REST_MEHFIL",
            "destination_lat": 17.5234,
            "destination_lon": 78.6341,
            "idempotency_key": "p12-idem-2",
        },
        headers=hdr,
    )
    assert r2.status_code == 200, r2.text
    o2 = r2.json()
    assert o2["pooling_eligible"] is True
    assert o2["strategy_selected"] in ("DBSCAN_OR_TOOLS_BATCH", "HUNGARIAN_SINGLE")

    # 3. Advance o1 -> PREPARING -> IN_TRANSIT -> DELIVERED
    for st in ("PREPARING", "IN_TRANSIT", "DELIVERED"):
        adv = client.post(
            f"/api/orders/lifecycle/{o1['order_id']}/advance",
            json={"target_status": st},
            headers=hdr,
        )
        assert adv.status_code == 200
        assert adv.json()["status"] == st

    # Invalid transition after DELIVERED returns 409
    bad = client.post(
        f"/api/orders/lifecycle/{o1['order_id']}/cancel",
        headers=hdr,
    )
    assert bad.status_code == 409

    # 4. Cancel o2 cleanly
    canc = client.post(f"/api/orders/lifecycle/{o2['order_id']}/cancel", headers=hdr)
    assert canc.status_code == 200
    assert canc.json()["status"] == "CANCELLED"
