from __future__ import annotations

import asyncio

import pytest

import main as main_module
from tests.test_phase1 import assert_snapshot_valid


def test_end_to_end_verified_review_lifecycle_and_grounding_integration(client):
    # Pause background loop during deterministic stepping
    client.post("/simulation/pause")

    # 1. Create order 1 (no eligible reviews yet -> live_pulse_score null, review_tags [])
    r1 = client.post(
        "/orders/create",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Hostel Gate 2",
            "kpt_mins": 0.1,
        },
    )
    assert r1.status_code == 201
    oid1 = r1.json()["order_id"]

    snap_initial = client.get("/simulation/state").json()
    assert_snapshot_valid(snap_initial)
    pub1 = next(o for o in snap_initial["orders"] if o["order_id"] == oid1)
    assert pub1["live_pulse_score"] is None
    assert pub1["review_tags"] == []

    # 2. Attempting to review BEFORE delivery must return 409 Conflict
    early_resp = client.post(
        "/reviews/submit",
        json={
            "order_id": oid1,
            "rating": 5,
            "review_text": "Trying to review before delivery arrives.",
        },
    )
    assert early_resp.status_code == 409

    # 3. Advance simulation inside TestClient's event-loop portal until ORD_101 reaches DELIVERED
    async def _advance_until_delivered() -> None:
        for _ in range(120):
            await main_module.engine.step(real_dt_seconds=1.0)
            if main_module.engine.orders[oid1].state.value == "DELIVERED":
                break

    assert client.portal is not None
    client.portal.call(_advance_until_delivered)
    assert main_module.engine.orders[oid1].state.value == "DELIVERED"

    # 4. Authorization checks: missing token -> 401, wrong token -> 403
    unauth = client.post(
        "/reviews/submit",
        json={
            "order_id": oid1,
            "rating": 4,
            "review_text": "Good portion size and taste.",
        },
    )
    assert unauth.status_code == 401

    forbidden = client.post(
        "/reviews/submit",
        headers={"X-Review-Token": "forged-token"},
        json={
            "order_id": oid1,
            "rating": 4,
            "review_text": "Good portion size and taste.",
        },
    )
    assert forbidden.status_code == 403

    # 5. Valid authorized submission succeeds (201)
    valid_token = main_module.engine.get_order_review_token(oid1)
    assert valid_token is not None

    ok_resp = client.post(
        "/reviews/submit",
        headers={"X-Review-Token": valid_token},
        json={
            "order_id": oid1,
            "rating": 4,
            "review_text": "Generous portions and tasty biryani, though preparation took 35 minutes.",
        },
    )
    assert ok_resp.status_code == 201
    sub_data = ok_resp.json()
    assert sub_data["verified_order"] is True
    assert sub_data["updated_live_pulse_score"] == 4.0
    aspects = {a["aspect"]: a["polarity"] for a in sub_data["aspect_tags"]}
    assert aspects["PORTION_SIZE"] == "POSITIVE"
    assert aspects["TASTE"] == "POSITIVE"
    assert aspects["PREPARATION_SPEED"] == "NEGATIVE"

    # Duplicate submission for the same order -> 409 Conflict
    dup_resp = client.post(
        "/reviews/submit",
        headers={"X-Review-Token": valid_token},
        json={
            "order_id": oid1,
            "rating": 5,
            "review_text": "Duplicate review attempt.",
        },
    )
    assert dup_resp.status_code == 409

    # 6. Check proposed GET /reviews/pulse & GET /reviews/restaurant endpoints
    branch_id = main_module.engine.orders[oid1].restaurant_branch_id
    pulse_resp = client.get(
        "/reviews/pulse",
        params={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "restaurant_branch_id": branch_id,
        },
    )
    assert pulse_resp.status_code == 200
    pulse_json = pulse_resp.json()
    assert pulse_json["live_pulse_score"] == 4.0
    assert pulse_json["operational_reliability"]["completed_orders"] >= 1
    assert pulse_json["operational_reliability"]["data_source"] == "SIMULATION_OPERATIONAL_TELEMETRY"

    list_resp = client.get(
        "/reviews/restaurant",
        params={
            "restaurant": "Mehfil Biryani",
            "restaurant_branch_id": branch_id,
        },
    )
    assert list_resp.status_code == 200
    assert len(list_resp.json()["reviews"]) == 1

    # 7. Next order at same restaurant branch & dish receives grounded Live-Pulse & matches WS schema
    r2 = client.post(
        "/orders/create",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Hostel Gate 2",
        },
    )
    assert r2.status_code == 201
    oid2 = r2.json()["order_id"]

    with client.websocket_connect("/ws/simulation") as ws:
        ws_snap = ws.receive_json()
        assert_snapshot_valid(ws_snap, allow_live_pulse=True)
        pub2 = next(o for o in ws_snap["orders"] if o["order_id"] == oid2)
        assert pub2["live_pulse_score"] == 4.0
        assert isinstance(pub2["review_tags"], list)
