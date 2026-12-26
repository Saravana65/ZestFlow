"""Phase 13 tests for expanded catalogue, server-side paise pricing, multi-item orders, auth, and security."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

import main


def _login_customer(client: TestClient, email: str = "customer@zestflow.local", password: str = "CustDev#2026") -> dict[str, str]:
    resp = client.post("/api/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200
    return {"Authorization": f"Bearer {resp.json()['access_token']}"}


def test_expanded_catalogue_has_30_restaurants_and_300_items():
    client = TestClient(main.app)
    r = client.get("/api/commerce/restaurants")
    assert r.status_code == 200
    data = r.json()
    assert data["total"] == 30
    assert data["is_demo_catalogue"] is True

    cats = client.get("/api/commerce/categories")
    assert cats.status_code == 200
    total_items = sum(c["item_count"] for c in cats.json()["categories"])
    assert total_items == 300

    # Original /restaurants fixture remains preserved (10 restaurants)
    orig = client.get("/restaurants")
    assert orig.status_code == 200
    assert orig.json()["total"] == 10


def test_server_side_paise_pricing_rejects_invalid_qty_and_cross_restaurant():
    client = TestClient(main.app)
    # Valid multi-item quote with variant & addon
    q = client.post(
        "/api/commerce/cart/quote",
        json={
            "restaurant_id": "REST_MEHFIL",
            "items": [
                {
                    "item_id": "REST_MEHFIL_ITEM_01",
                    "quantity": 3,
                    "variant_id": "REST_MEHFIL_ITEM_01_LRG",
                    "addon_ids": ["REST_MEHFIL_ITEM_01_ADD_1"],
                    "special_instructions": "Less spicy",
                },
                {"item_id": "REST_MEHFIL_ITEM_02", "quantity": 1},
            ],
            "delivery_mode": "IMMEDIATE",
            "promo_code": "ZEST20",
        },
    )
    assert q.status_code == 200, q.text
    pricing = q.json()["pricing"]
    assert pricing["subtotal_paise"] > 0
    assert pricing["discount_paise"] > 0
    assert pricing["total_paise"] == (
        pricing["subtotal_paise"]
        - pricing["discount_paise"]
        + pricing["delivery_fee_paise"]
        + pricing["platform_fee_paise"]
        + pricing["tax_paise"]
    )

    # Invalid quantity rejected
    bad_qty = client.post(
        "/api/commerce/cart/quote",
        json={"restaurant_id": "REST_MEHFIL", "items": [{"item_id": "REST_MEHFIL_ITEM_01", "quantity": 0}]},
    )
    assert bad_qty.status_code == 400

    # Cross-restaurant item rejected
    cross = client.post(
        "/api/commerce/cart/quote",
        json={"restaurant_id": "REST_MEHFIL", "items": [{"item_id": "REST_PISTA_HOUSE_ITEM_01", "quantity": 1}]},
    )
    assert cross.status_code == 400


def test_unified_multi_item_order_lifecycle_scheduled_pooling_and_authz():
    client = TestClient(main.app)
    hdr1 = _login_customer(client, "customer@zestflow.local", "CustDev#2026")
    hdr2 = _login_customer(client, "customer2@zestflow.local", "CustDev#2026")

    # 1. Create single coherent multi-item order (3 dishes)
    res1 = client.post(
        "/api/commerce/orders",
        json={
            "restaurant_id": "REST_MEHFIL",
            "items": [
                {"item_id": "REST_MEHFIL_ITEM_01", "quantity": 2},
                {"item_id": "REST_MEHFIL_ITEM_02", "quantity": 1},
                {"item_id": "REST_MEHFIL_ITEM_06", "quantity": 1},
            ],
            "destination_lat": 17.5230,
            "destination_lon": 78.6338,
            "destination_label": "Boys Hostel Gate 2",
            "delivery_mode": "IMMEDIATE",
            "payment_method": "DIGITAL_SIMULATED",
            "idempotency_key": "p13-multi-1",
        },
        headers=hdr1,
    )
    assert res1.status_code == 200, res1.text
    o1 = res1.json()
    assert len(o1["items"]) == 3
    assert o1["payment"]["status"] == "SIMULATED_PAID"
    assert o1["logistics"]["assigned_rider_id"] is not None
    assert o1["logistics"]["freshness_score"] > 0.0
    assert o1["logistics"]["route_distance_km"] > 0.0

    # Idempotency returns exact same order
    res1_dup = client.post(
        "/api/commerce/orders",
        json={
            "restaurant_id": "REST_MEHFIL",
            "items": [{"item_id": "REST_MEHFIL_ITEM_01", "quantity": 2}],
            "idempotency_key": "p13-multi-1",
        },
        headers=hdr1,
    )
    assert res1_dup.status_code == 200
    assert res1_dup.json()["order_id"] == o1["order_id"]

    # Customer 2 cannot view Customer 1's order (403)
    unauth = client.get(f"/api/commerce/orders/{o1['order_id']}", headers=hdr2)
    assert unauth.status_code == 403

    # 2. Scheduled order with Reverse KOT kitchen_release_iso
    future_iso = (datetime.now(timezone.utc) + timedelta(minutes=60)).isoformat()
    res_sched = client.post(
        "/api/commerce/orders",
        json={
            "restaurant_id": "REST_PISTA_HOUSE",
            "items": [
                {"item_id": "REST_PISTA_HOUSE_ITEM_01", "quantity": 1},
                {"item_id": "REST_PISTA_HOUSE_ITEM_06", "quantity": 1},
            ],
            "delivery_mode": "SCHEDULED",
            "scheduled_target_iso": future_iso,
            "payment_method": "COD_SIMULATED",
        },
        headers=hdr1,
    )
    assert res_sched.status_code == 200, res_sched.text
    o_sched = res_sched.json()
    assert o_sched["logistics"]["kitchen_release_iso"] is not None
    assert o_sched["logistics"]["pooling_eligible"] is True

    # 3. Verify bridged into SimulationEngine, advance o1 -> DELIVERED and cancel o_sched
    assert o1["order_id"] in main.engine.orders
    remaining_steps = ("OUT_FOR_DELIVERY", "DELIVERED") if o1["status"] == "PREPARING" else ("PREPARING", "OUT_FOR_DELIVERY", "DELIVERED")
    for st in remaining_steps:
        adv = client.post(
            f"/api/commerce/orders/{o1['order_id']}/advance",
            json={"target_status": st},
            headers=hdr1,
        )
        assert adv.status_code == 200
        assert adv.json()["status"] == st

    canc = client.post(f"/api/commerce/orders/{o_sched['order_id']}/cancel", headers=hdr1)
    assert canc.status_code == 200
    assert canc.json()["status"] == "CANCELLED"

    # 4. Customer registration, profile, addresses, favorites
    reg = client.post(
        "/api/auth/register",
        json={"email": "newcust_p13@zestflow.local", "password": "NewUser#2026", "full_name": "Aarav Test"},
    )
    assert reg.status_code == 200
    nhdr = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    assert client.get("/api/commerce/profile", headers=nhdr).json()["full_name"] == "Aarav Test"
    assert len(client.get("/api/commerce/addresses", headers=nhdr).json()["addresses"]) >= 3
    fav = client.post("/api/commerce/favorites/REST_MEHFIL", headers=nhdr)
    assert fav.status_code == 200
    assert fav.json()["is_favorite"] is True


def test_rider_locks_never_reuse_occupied_riders(client):
    from core.unified_commerce import unified_commerce_service

    login = client.post(
        "/api/auth/login",
        json={"email": "customer@zestflow.local", "password": "CustDev#2026"},
    )
    assert login.status_code == 200
    hdr = {"Authorization": f"Bearer {login.json()['access_token']}"}

    menu = client.get("/api/commerce/restaurants/REST_MEHFIL").json()["menu"]
    item_id = menu[0]["item_id"]

    # Occupy all 4 candidate riders
    unified_commerce_service._rider_locks = {
        "R-ZF-101": "ZFO-LOCK-1",
        "R-ZF-102": "ZFO-LOCK-2",
        "R-ZF-103": "ZFO-LOCK-3",
        "R-ZF-104": "ZFO-LOCK-4",
    }
    try:
        res = client.post(
            "/api/commerce/orders",
            json={
                "restaurant_id": "REST_MEHFIL",
                "items": [{"item_id": item_id, "quantity": 1}],
                "destination_lat": 17.5200,
                "destination_lon": 78.6300,
                "destination_label": "Hostel Gate 2",
                "delivery_mode": "IMMEDIATE",
                "payment_method": "COD_SIMULATED",
            },
            headers=hdr,
        )
        assert res.status_code == 200, res.text
        data = res.json()
        assert data["logistics"]["assigned_rider_id"] is None
        assert data["logistics"]["strategy_selected"] == "QUEUED_NO_AVAILABLE_RIDER"
    finally:
        unified_commerce_service._rider_locks.clear()


def test_coordinate_serviceability_distance_fee_and_eta(client):
    near = client.get("/api/commerce/restaurants?lat=17.5230&lon=78.6338").json()["restaurants"][0]
    assert near["serviceable"] is True
    assert near["delivery_distance_km"] <= 15.0
    assert near["delivery_fee_paise"] in (1500, 2500, 3500, 4900)

    # Uppal Ring Road (~15+ km away from Keesara campus)
    far = client.get("/api/commerce/restaurants?lat=17.3500&lon=78.4800").json()["restaurants"][0]
    assert far["delivery_distance_km"] > near["delivery_distance_km"]
    assert far["estimated_delivery_mins"] > near["estimated_delivery_mins"]
    assert far["serviceable"] is False
    assert "Outside" in (far["serviceability_reason"] or "")

    menu = client.get(f"/api/commerce/restaurants/{far['restaurant_id']}").json()["menu"]
    q_far = client.post(
        "/api/commerce/cart/quote",
        json={
            "restaurant_id": far["restaurant_id"],
            "items": [{"item_id": menu[0]["item_id"], "quantity": 1}],
            "delivery_mode": "IMMEDIATE",
            "destination_lat": 17.3500,
            "destination_lon": 78.4800,
        },
    )
    assert q_far.status_code == 400
    assert "Outside" in q_far.json()["detail"]
