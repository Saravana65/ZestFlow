from __future__ import annotations

from datetime import timedelta

import main as main_module
from tests.test_phase1 import assert_snapshot_valid


def test_restaurants_categories_search_and_locations(client):
    # 1. GET /restaurants
    resp = client.get("/restaurants")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 10
    assert len(data["restaurants"]) == 10
    first = data["restaurants"][0]
    assert first["restaurant_id"] == "REST_MEHFIL"
    assert first["live_pulse_score"] is None
    assert first["review_tags"] == []
    assert len(first["coords"]) == 2

    # Filter by cuisine
    biryani_resp = client.get("/restaurants", params={"cuisine": "Biryani"})
    assert biryani_resp.status_code == 200
    assert biryani_resp.json()["total"] >= 1
    assert all(
        any("biryani" in c.lower() for c in r["cuisine_categories"])
        for r in biryani_resp.json()["restaurants"]
    )

    # 2. GET /restaurants/{id}
    detail = client.get("/restaurants/REST_MEHFIL")
    assert detail.status_code == 200
    d_json = detail.json()
    assert d_json["restaurant"]["restaurant_id"] == "REST_MEHFIL"
    assert len(d_json["menu"]) == 3
    assert d_json["pulse"]["live_pulse_score"] is None
    assert d_json["pulse"]["confidence"] == "INSUFFICIENT_DATA"

    assert client.get("/restaurants/REST_UNKNOWN").status_code == 404

    # 3. GET /restaurants/{id}/menu with filters
    menu_all = client.get("/restaurants/REST_MEHFIL/menu")
    assert menu_all.status_code == 200
    assert menu_all.json()["total"] == 3

    menu_veg = client.get("/restaurants/REST_MEHFIL/menu", params={"dietary_type": "VEG"})
    assert menu_veg.status_code == 200
    assert menu_veg.json()["total"] >= 1
    assert all(item["dietary_type"] == "VEG" for item in menu_veg.json()["items"])

    menu_cat = client.get("/restaurants/REST_MEHFIL/menu", params={"category": "Biryani"})
    assert menu_cat.status_code == 200
    assert menu_cat.json()["total"] >= 1
    assert all(item["category"] == "Biryani" for item in menu_cat.json()["items"])

    assert client.get("/restaurants/REST_UNKNOWN/menu").status_code == 404

    # 4. GET /categories
    cats = client.get("/categories")
    assert cats.status_code == 200
    c_json = cats.json()
    assert c_json["total"] >= 5
    assert any(c["name"] == "Biryani" for c in c_json["categories"])

    # 5. GET /search
    search_resp = client.get("/search", params={"q": "biryani"})
    assert search_resp.status_code == 200
    s_json = search_resp.json()
    assert s_json["total_restaurants"] >= 1
    assert s_json["total_items"] >= 1

    search_filtered = client.get("/search", params={"q": "", "category": "Ice Cream"})
    assert search_filtered.status_code == 200
    assert all(i["category"] == "Ice Cream" for i in search_filtered.json()["items"])

    # 6. GET /locations
    locs = client.get("/locations")
    assert locs.status_code == 200
    l_json = locs.json()
    assert l_json["total"] == 5
    assert any(loc["location_id"] == "LOC_HOSTEL_GATE_2" for loc in l_json["locations"])

    locs_zone = client.get("/locations", params={"zone_id": "ZONE_NORTH_HOSTELS"})
    assert locs_zone.status_code == 200
    assert locs_zone.json()["total"] >= 1
    assert all(loc["campus_zone_id"] == "ZONE_NORTH_HOSTELS" for loc in locs_zone.json()["locations"])


def test_create_order_with_catalogue_ids_and_order_views(client):
    client.post("/simulation/pause")

    # Validation errors on POST /orders/create
    assert (
        client.post(
            "/orders/create",
            json={"restaurant_id": "REST_BAD", "menu_item_id": "ITEM_MEHFIL_CHICKEN_BIRYANI", "location_id": "LOC_HOSTEL_GATE_2"},
        ).status_code
        == 404
    )
    assert (
        client.post(
            "/orders/create",
            json={"restaurant_id": "REST_MEHFIL", "menu_item_id": "ITEM_BAD", "location_id": "LOC_HOSTEL_GATE_2"},
        ).status_code
        == 404
    )
    assert (
        client.post(
            "/orders/create",
            json={"restaurant_id": "REST_MEHFIL", "menu_item_id": "ITEM_MEHFIL_CHICKEN_BIRYANI", "location_id": "LOC_BAD"},
        ).status_code
        == 404
    )
    # Mismatched restaurant_id and menu_item_id -> 422
    assert (
        client.post(
            "/orders/create",
            json={"restaurant_id": "REST_MEHFIL", "menu_item_id": "ITEM_CREAM_BELGIAN_CHOC", "location_id": "LOC_HOSTEL_GATE_2"},
        ).status_code
        == 422
    )
    # Missing both name and ID -> 422
    assert client.post("/orders/create", json={"restaurant": "Mehfil Biryani"}).status_code == 422

    # Immediate order via catalogue IDs
    r1 = client.post(
        "/orders/create",
        json={
            "restaurant_id": "REST_MEHFIL",
            "menu_item_id": "ITEM_MEHFIL_CHICKEN_BIRYANI",
            "location_id": "LOC_HOSTEL_GATE_2",
            "target_time": None,
        },
    )
    assert r1.status_code == 201
    oid1 = r1.json()["order_id"]
    assert r1.json()["state"] == "KOT_FIRED_PREPARING"

    # Scheduled order via catalogue IDs (4 hours ahead -> SCHEDULED_HOLD)
    future_target = (main_module.engine.sim_clock + timedelta(hours=4)).isoformat()
    r2 = client.post(
        "/orders/create",
        json={
            "restaurant_id": "REST_CREAM",
            "menu_item_id": "ITEM_CREAM_BELGIAN_CHOC",
            "location_id": "LOC_GIRLS_HOSTEL_GATE",
            "target_time": future_target,
        },
    )
    assert r2.status_code == 201
    oid2 = r2.json()["order_id"]
    assert r2.json()["state"] == "SCHEDULED_HOLD"

    # Frozen WS/simulation contract remains 100% valid
    snap = client.get("/simulation/state").json()
    assert_snapshot_valid(snap)

    # GET /orders (all, active, scheduled, completed)
    all_orders = client.get("/orders").json()
    assert all_orders["total"] == 2
    assert all_orders["counts"]["active"] == 1
    assert all_orders["counts"]["scheduled"] == 1
    assert all_orders["counts"]["completed"] == 0

    active_orders = client.get("/orders", params={"status_group": "active"}).json()
    assert active_orders["total"] == 1
    assert active_orders["orders"][0]["order_id"] == oid1

    scheduled_orders = client.get("/orders", params={"status_group": "scheduled"}).json()
    assert scheduled_orders["total"] == 1
    assert scheduled_orders["orders"][0]["order_id"] == oid2

    # GET /orders/{order_id}
    detail1 = client.get(f"/orders/{oid1}")
    assert detail1.status_code == 200
    d1 = detail1.json()
    assert d1["restaurant_id"] == "REST_MEHFIL"
    assert d1["menu_item_id"] == "ITEM_MEHFIL_CHICKEN_BIRYANI"
    assert d1["location_id"] == "LOC_HOSTEL_GATE_2"
    assert d1["campus_zone_id"] == "ZONE_NORTH_HOSTELS"
    assert d1["price_inr"] == 249.0
    assert d1["dietary_type"] == "NON_VEG"
    assert len(d1["route_coords"]) >= 2

    assert client.get("/orders/ORD_DOES_NOT_EXIST").status_code == 404


def test_restaurant_pulse_and_pooling_eligible(client):
    client.post("/simulation/pause")

    # Initially null live_pulse_score when no genuine reviews exist
    pulse_before = client.get("/restaurants/REST_MEHFIL/pulse")
    assert pulse_before.status_code == 200
    assert pulse_before.json()["live_pulse_score"] is None
    assert pulse_before.json()["eligible_count"] == 0

    assert client.get("/restaurants/REST_UNKNOWN/pulse").status_code == 404

    # Create immediate order from REST_MEHFIL
    r1 = client.post(
        "/orders/create",
        json={
            "restaurant_id": "REST_MEHFIL",
            "menu_item_id": "ITEM_MEHFIL_CHICKEN_BIRYANI",
            "location_id": "LOC_HOSTEL_GATE_2",
            "kpt_mins": 0.1,
        },
    )
    assert r1.status_code == 201
    oid1 = r1.json()["order_id"]

    # Check GET /pooling/eligible while order is active
    pool_resp = client.get(
        "/pooling/eligible",
        params={"restaurant_id": "REST_MEHFIL", "location_id": "LOC_HOSTEL_GATE_2"},
    )
    assert pool_resp.status_code == 200
    p_json = pool_resp.json()
    assert p_json["active_algorithm"] == "A_STAR"
    assert len(p_json["opportunities"]) >= 1
    opp = p_json["opportunities"][0]
    assert oid1 in opp["current_order_ids"]
    assert opp["remaining_capacity"] >= 1
    assert opp["eligible_for_pooling"] is True

    # Invalid IDs on GET /pooling/eligible -> 404
    assert client.get("/pooling/eligible", params={"restaurant_id": "REST_BAD"}).status_code == 404
    assert client.get("/pooling/eligible", params={"location_id": "LOC_BAD"}).status_code == 404

    # Advance simulation until order reaches DELIVERED, then submit verified review
    async def _advance_until_delivered() -> None:
        for _ in range(120):
            await main_module.engine.step(real_dt_seconds=1.0)
            if main_module.engine.orders[oid1].state.value == "DELIVERED":
                break

    assert client.portal is not None
    client.portal.call(_advance_until_delivered)
    assert main_module.engine.orders[oid1].state.value == "DELIVERED"

    token = main_module.engine.get_order_review_token(oid1)
    assert token is not None
    rev = client.post(
        "/reviews/submit",
        headers={"X-Review-Token": token},
        json={
            "order_id": oid1,
            "rating": 5,
            "review_text": "Tasty biryani and generous portion size, delivered hot!",
        },
    )
    assert rev.status_code == 201

    # Pulse endpoint now reflects the verified review
    pulse_after = client.get("/restaurants/REST_MEHFIL/pulse")
    assert pulse_after.status_code == 200
    pa = pulse_after.json()
    assert pa["eligible_count"] == 1
    assert pa["live_pulse_score"] == 5.0
    assert pa["contains_demo_data"] is False
