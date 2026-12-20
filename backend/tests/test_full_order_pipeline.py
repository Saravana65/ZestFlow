from __future__ import annotations

from models.responses import OrderState
import main as main_module


def test_full_grounded_order_lifecycle_idempotency_and_verified_review(client):
    idem_key = "ui-submit-001"
    payload = {
        "restaurant": "Mehfil Biryani",
        "food_item": "Chicken Dum Biryani",
        "location": "Hostel Gate 2",
        "target_time": None,
    }

    r1 = client.post("/orders/create", json=payload, headers={"X-Idempotency-Key": idem_key})
    assert r1.status_code == 201
    r2 = client.post("/orders/create", json=payload, headers={"X-Idempotency-Key": idem_key})
    assert r2.status_code == 201
    assert r1.json()["order_id"] == r2.json()["order_id"]

    order_id = r1.json()["order_id"]
    snap = client.get("/simulation/state").json()
    assert len(snap["orders"]) == 1
    ord_view = snap["orders"][0]
    assert ord_view["restaurant_coords"] == [17.5165, 78.6272]
    assert ord_view["drop_coords"] == [17.523, 78.6338]
    assert ord_view["live_eta_mins"] > 0

    # Advance real SimulationEngine until order completes delivery cleanly
    async def _advance_to_delivery():
        for _ in range(150):
            await main_module.engine.step(real_dt_seconds=1.0)
            if main_module.engine.orders[order_id].state == OrderState.DELIVERED:
                break

    # Advance on the API lifespan loop, where the engine lock is owned.
    # A separate asyncio.run loop can race the background simulation tick.
    assert client.portal is not None
    client.portal.call(_advance_to_delivery)
    rec = main_module.engine.orders[order_id]
    assert rec.state == OrderState.DELIVERED
    assert rec.review_token is not None

    # Submit a verified order review -> subsequent order receives live_pulse_score & tags
    rev_resp = client.post(
        "/reviews/submit",
        json={"order_id": order_id, "rating": 5, "review_text": "Fresh hot biryani with generous portion."},
        headers={"X-Review-Token": rec.review_token},
    )
    assert rev_resp.status_code == 201

    r3 = client.post(
        "/orders/create",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Girls Hostel Gate",
            "target_time": None,
        },
    )
    assert r3.status_code == 201
    snap_after = client.get("/simulation/state").json()
    ord3 = next(o for o in snap_after["orders"] if o["order_id"] == r3.json()["order_id"])
    assert ord3["live_pulse_score"] is not None
    assert 1.0 <= ord3["live_pulse_score"] <= 5.0
    assert isinstance(ord3["review_tags"], list)
