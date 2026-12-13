from __future__ import annotations

import asyncio
from datetime import datetime, timedelta

import main as main_module
from config import IST_TZ
from models.responses import OrderState


def test_timely_ordering_full_kot_countdown_dispatch_and_delivery_completion(client):
    sim_now = datetime.fromisoformat(client.get("/simulation/state").json()["sim_time"])
    target_dt = sim_now + timedelta(minutes=30)

    r = client.post(
        "/orders/create",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Hostel Gate 2",
            "target_time": target_dt.isoformat(),
        },
    )
    assert r.status_code == 201
    oid = r.json()["order_id"]
    assert r.json()["state"] == "SCHEDULED_HOLD"

    # Past target_time rejected cleanly with 422
    past_dt = sim_now - timedelta(minutes=10)
    r_bad = client.post(
        "/orders/create",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Hostel Gate 2",
            "target_time": past_dt.isoformat(),
        },
    )
    assert r_bad.status_code == 422

    # Verify KOT countdown derived strictly relative to sim_time
    snap0 = client.get("/simulation/state").json()
    ord0 = next(o for o in snap0["orders"] if o["order_id"] == oid)
    kot_dt = datetime.fromisoformat(ord0["kot_trigger_time"])
    sim_dt = datetime.fromisoformat(snap0["sim_time"])
    assert kot_dt > sim_dt
    assert ord0["kot_fired"] is False

    # Inspect detailed proposed scheduling state
    sched = client.get(f"/scheduling/orders/{oid}")
    assert sched.status_code == 200
    assert sched.json()["plan"]["order_id"] == oid

    # Advance real SimulationEngine past KOT trigger -> kitchen fires -> rider delivers cleanly
    async def _advance():
        seen_kot = False
        for _ in range(250):
            await main_module.engine.step(real_dt_seconds=1.0)
            rec = main_module.engine.orders[oid]
            if rec.kot_fired:
                seen_kot = True
            if rec.state == OrderState.DELIVERED:
                break
        return seen_kot

    fired = asyncio.run(_advance())
    assert fired is True
    assert main_module.engine.orders[oid].state == OrderState.DELIVERED
    assert main_module.engine.orders[oid].live_eta_mins == 0.0
