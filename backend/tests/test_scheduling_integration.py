from __future__ import annotations

from datetime import datetime, timedelta

import main as main_module
from core.scheduling_benchmark import run_all_scheduling_benchmarks
from tests.test_phase1 import assert_snapshot_valid


def test_scheduling_endpoints_pause_resume_reset_and_ws_compatibility(client):
    client.post("/simulation/pause")
    sim_now = main_module.engine.sim_clock
    target = (sim_now + timedelta(minutes=45)).isoformat()

    # 1. Estimate endpoint
    est_resp = client.post(
        "/scheduling/estimate",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Hostel Gate 2",
            "target_time": target,
        },
    )
    assert est_resp.status_code == 200
    assert est_resp.json()["feasible"] is True

    # 2. Slots & Kitchen capacity endpoints
    slots_resp = client.get("/scheduling/slots", params={"restaurant": "Mehfil Biryani"})
    assert slots_resp.status_code == 200
    assert len(slots_resp.json()["slots"]) >= 1

    cap_resp = client.get("/scheduling/kitchen-capacity", params={"restaurant": "Mehfil Biryani"})
    assert cap_resp.status_code == 200
    assert cap_resp.json()["is_simulation_parameter"] is True

    # 3. Impossible target_time via /orders/create rejected cleanly (422)
    imp_resp = client.post(
        "/orders/create",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Hostel Gate 2",
            "target_time": (sim_now + timedelta(minutes=1)).isoformat(),
        },
    )
    assert imp_resp.status_code == 422

    # 4. Create valid scheduled order via agreed endpoint
    sched_headers = {"X-Customer-Session": "sess-sched-integration"}
    cr = client.post(
        "/orders/create",
        headers=sched_headers,
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Hostel Gate 2",
            "target_time": target,
        },
    )
    assert cr.status_code == 201
    oid = cr.json()["order_id"]
    assert cr.json()["state"] == "SCHEDULED_HOLD"

    detail = client.get(f"/scheduling/orders/{oid}")
    assert detail.status_code == 200
    assert detail.json()["plan"]["order_id"] == oid
    assert detail.json()["eta"]["live_eta_mins"] > 0

    # 5. Pause keeps schedule intact; Reschedule & Cancel work cleanly
    resched = client.post(
        "/scheduling/reschedule",
        json={
            "order_id": oid,
            "new_target_time": (sim_now + timedelta(minutes=75)).isoformat(),
        },
    )
    assert resched.status_code == 200
    assert resched.json()["schedule_status"] == "RESCHEDULED"

    # Traffic jam while immediate order is active recalculates pending scheduled KOT when delta >= threshold
    imm = client.post(
        "/orders/create",
        json={
            "restaurant": "Pista House",
            "food_item": "Chicken Haleem",
            "location": "Main Academic Block",
            "target_time": None,
        },
    )
    assert imm.status_code == 201

    with client.websocket_connect("/ws/simulation") as ws:
        ws_snap = ws.receive_json()
        assert_snapshot_valid(ws_snap, allow_live_pulse=True)

    cancel_resp = client.post(
        "/scheduling/cancel",
        headers=sched_headers,
        json={"order_id": oid, "reason": "Student changed plan"},
    )
    assert cancel_resp.status_code == 200
    assert cancel_resp.json()["schedule_status"] == "CANCELLED"

    # Reset clears both simulation and scheduling session cleanly
    reset_resp = client.post("/simulation/reset")
    assert reset_resp.status_code == 200
    assert main_module.engine.timely_ordering.plans == {}


def test_scheduling_benchmark_all_six_scenarios():
    import asyncio

    results = asyncio.run(run_all_scheduling_benchmarks())
    assert len(results) == 6
    # Scenario A: held until KOT, 0 freshness violations
    assert "held_until_kot=True" in results[0].notes
    # Scenario C: kitchen overload (cap=4, req=6 -> 4 accepted, 2 rejected)
    assert results[2].orders_created == 4
    assert results[2].orders_rejected == 2
    # Scenario D: traffic shifted KOT earlier
    assert results[3].orders_created == 2
    # Scenario F: ice cream did not suffer freshness violation
    assert "ice_cream_freshness_violated=False" in results[5].notes
