from __future__ import annotations

from datetime import datetime, timedelta

import pytest

from config import IST_TZ
from core.heuristics import classify_simulation_dish_defaults, evaluate_order_freshness


def test_freshness_deadline_and_waiting_accounting():
    ready_at = datetime(2026, 12, 11, 13, 0, 0, tzinfo=IST_TZ)

    # Biryani (32m): rider picks up 5m after food ready, 10m transit -> 15m <= 32m (feasible)
    ok = evaluate_order_freshness(
        food_ready_time=ready_at,
        predicted_pickup_time=ready_at + timedelta(minutes=5),
        transit_duration_mins=10.0,
        freshness_limit_mins=32.0,
    )
    assert ok.is_feasible is True
    assert ok.elapsed_since_ready_mins == 15.0
    assert ok.remaining_freshness_mins == 17.0

    # Ice cream (8m): 4m post-ready restaurant wait + 6m transit = 10m > 8m -> violated!
    melted = evaluate_order_freshness(
        food_ready_time=ready_at,
        predicted_pickup_time=ready_at + timedelta(minutes=4),
        transit_duration_mins=6.0,
        freshness_limit_mins=8.0,
        penalty_weight=2.0,
    )
    assert melted.is_feasible is False
    assert melted.freshness_violation_mins == 2.0
    assert melted.experimental_penalty_mins == 4.0

    _, ice_cream_fresh = classify_simulation_dish_defaults("Belgian Chocolate Ice Cream")
    _, pizza_fresh = classify_simulation_dish_defaults("Margherita Pizza")
    _, biryani_fresh = classify_simulation_dish_defaults("Chicken Dum Biryani")
    assert 5.0 <= ice_cream_fresh <= 10.0
    assert 20.0 <= pizza_fresh <= 30.0
    assert 25.0 <= biryani_fresh <= 40.0


def test_spawn_pool_order_does_not_override_short_freshness_for_ice_cream(client):
    # First order: Cream Stone Ice Cream (short freshness ~8m)
    o1 = client.post(
        "/chaos/spawn-pool-order",
        json={
            "restaurant": "Cream Stone",
            "food_item": "Belgian Chocolate Ice Cream",
            "location": "Hostel Gate 2",
            "target_time": None,
        },
    )
    assert o1.status_code == 200
    assert o1.json()["is_pooled"] is False

    # Second order at same restaurant & gate: must NOT pool onto ice cream batch if freshness is tight
    # or at least verify ice cream kept its short freshness limit (<= 10.0), NOT forced to 25.0!
    snap = client.get("/simulation/state").json()
    ice_order = snap["orders"][0]
    assert ice_order["freshness_limit_mins"] <= 10.0

    o2 = client.post(
        "/chaos/spawn-pool-order",
        json={
            "restaurant": "Cream Stone",
            "food_item": "Mango Ice Cream",
            "location": "Hostel Gate 2",
            "target_time": None,
            "kpt_mins": 8.0,
        },
    )
    assert o2.status_code == 200
    # Combined 4m extra KPT wait + ~5.9m transit exceeds 8m ice cream freshness -> must assign separate rider
    assert o2.json()["is_pooled"] is False
    assert o2.json()["rider_id"] != o1.json()["rider_id"]
