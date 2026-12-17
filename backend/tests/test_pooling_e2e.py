from __future__ import annotations

from datetime import datetime

from core.demo_scenarios import run_all_demo_scenarios


def test_pooling_e2e_compatible_pooling_surge_gbfs_and_ice_cream_protection(client):
    # 1. Compatible campus orders from same restaurant to nearby gates pool smoothly
    r1 = client.post(
        "/orders/create",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Hostel Gate 2",
            "target_time": None,
        },
    )
    r2 = client.post(
        "/chaos/spawn-pool-order",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Girls Hostel Gate",
            "target_time": None,
        },
    )
    assert r1.status_code == 201
    assert r2.status_code == 200
    assert r2.json()["is_pooled"] is True

    # 2. Surge demand >= 4 orders switches active_algorithm to GREEDY_BEST_FIRST
    client.post(
        "/orders/create",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Mutton Biryani",
            "location": "Hostel Gate 2",
            "target_time": None,
        },
    )
    ice = client.post(
        "/orders/create",
        json={
            "restaurant": "Cream Stone",
            "food_item": "Belgian Chocolate Ice Cream",
            "location": "Main Academic Block Gate",
            "target_time": None,
            "freshness_limit_mins": 8.0,
        },
    )
    assert ice.status_code == 201

    snap = client.get("/simulation/state").json()
    assert snap["active_algorithm"] == "GREEDY_BEST_FIRST"
    ice_ord = next(o for o in snap["orders"] if o["order_id"] == ice.json()["order_id"])
    assert ice_ord["freshness_limit_mins"] == 8.0
    assert ice_ord["is_pooled"] is False


def test_demo_scenarios_a_through_e_produce_verified_results():
    import asyncio

    results = asyncio.run(run_all_demo_scenarios())
    assert len(results) == 5
    by_name = {r.scenario: r for r in results}
    assert by_name["B. Intelligent Food Pooling"].pooled_orders == 2
    assert by_name["E. Freshness-Sensitive + Surge GBFS"].active_algorithm == "GREEDY_BEST_FIRST"
