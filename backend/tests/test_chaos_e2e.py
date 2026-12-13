from __future__ import annotations


def test_chaos_controls_traffic_kitchen_delay_and_error_codes(client):
    r_ord = client.post(
        "/orders/create",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Hostel Gate 2",
            "target_time": None,
        },
    )
    assert r_ord.status_code == 201
    oid = r_ord.json()["order_id"]

    snap0 = client.get("/simulation/state").json()
    ord0 = next(o for o in snap0["orders"] if o["order_id"] == oid)
    rid = ord0["rider_id"]
    rider0 = next(r for r in snap0["riders"] if r["rider_id"] == rid)
    r_ver = rider0["route_version"]
    eta_before = ord0["live_eta_mins"]

    # 1. Traffic jam injection increases ETA and preserves multiplier
    r_traf = client.post(
        "/chaos/traffic",
        json={
            "rider_id": rid,
            "route_version": r_ver,
            "segment_index": 0,
            "traffic_multiplier": 3.0,
        },
    )
    assert r_traf.status_code == 200
    assert r_traf.json()["success"] is True

    # Stale route version or out-of-bounds segment rejected properly
    r_stale = client.post(
        "/chaos/traffic",
        json={
            "rider_id": rid,
            "route_version": r_ver + 99,
            "segment_index": 0,
            "traffic_multiplier": 2.0,
        },
    )
    assert r_stale.status_code == 409

    r_bad_seg = client.post(
        "/chaos/traffic",
        json={
            "rider_id": rid,
            "route_version": r_ver,
            "segment_index": 99,
            "traffic_multiplier": 2.0,
        },
    )
    assert r_bad_seg.status_code == 422

    # 2. Kitchen delay increases KPT remaining and dynamic ETA
    r_delay = client.post(
        "/chaos/kitchen-delay",
        json={"order_id": oid, "delay_minutes": 12.0},
    )
    assert r_delay.status_code == 200
    assert r_delay.json()["success"] is True

    snap1 = client.get("/simulation/state").json()
    ord1 = next(o for o in snap1["orders"] if o["order_id"] == oid)
    assert ord1["live_eta_mins"] > eta_before
    assert ord1["kpt_remaining_mins"] >= 12.0

    # Unknown rider/order -> 404
    assert (
        client.post(
            "/chaos/kitchen-delay",
            json={"order_id": "ORD_UNKNOWN", "delay_minutes": 5.0},
        ).status_code
        == 404
    )
    assert (
        client.post(
            "/chaos/traffic",
            json={
                "rider_id": "R999",
                "route_version": 1,
                "segment_index": 0,
                "traffic_multiplier": 2.0,
            },
        ).status_code
        == 404
    )
