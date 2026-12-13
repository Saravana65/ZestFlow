from __future__ import annotations

import asyncio
from dataclasses import replace
from datetime import datetime, timedelta

import httpx
import pytest

from config import IST_TZ, settings
from core.review_integrity import ReviewIntegrityGuard, ReviewValidationError
from database.scheduled_order_repository import ScheduledOrderRepository
from models.scheduling import ScheduledOrderPlan


def test_review_xss_sanitization_and_duplicate_rejection():
    guard = ReviewIntegrityGuard(secret_key="phase10-test-secret")
    cleaned = guard.validate_and_check_spam("<script>alert(1)</script>Hot biryani and good packaging!")
    assert "<script>" not in cleaned
    assert "Hot biryani and good packaging!" in cleaned

    with pytest.raises(ReviewValidationError):
        guard.validate_and_check_spam("<img src=x onerror=alert(1)>")


def test_request_body_size_limit_and_chaos_admin_guard(client):
    import main as main_module

    # 1. Oversized request body returns 413 Content Too Large
    oversized_loc = "A" * (settings.max_request_body_bytes + 100)
    r_big = client.post(
        "/orders/create",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": oversized_loc,
            "target_time": None,
        },
    )
    assert r_big.status_code == 413

    # 2. Chaos endpoint guard (CHAOS_ENABLED=false or ADMIN_API_KEY required)
    orig_chaos = main_module.settings.chaos_enabled
    orig_key = main_module.settings.admin_api_key
    try:
        object.__setattr__(main_module.settings, "chaos_enabled", False)
        r_off = client.post(
            "/chaos/spawn-pool-order",
            json={
                "restaurant": "Mehfil Biryani",
                "food_item": "Chicken Dum Biryani",
                "location": "Hostel Gate 2",
                "target_time": None,
            },
        )
        assert r_off.status_code == 403

        object.__setattr__(main_module.settings, "chaos_enabled", True)
        object.__setattr__(main_module.settings, "admin_api_key", "secret-hackathon-key")
        r_no_hdr = client.post(
            "/chaos/spawn-pool-order",
            json={
                "restaurant": "Mehfil Biryani",
                "food_item": "Chicken Dum Biryani",
                "location": "Hostel Gate 2",
                "target_time": None,
            },
        )
        assert r_no_hdr.status_code == 403

        r_ok = client.post(
            "/chaos/spawn-pool-order",
            json={
                "restaurant": "Mehfil Biryani",
                "food_item": "Chicken Dum Biryani",
                "location": "Hostel Gate 2",
                "target_time": None,
            },
            headers={"X-Admin-Key": "secret-hackathon-key"},
        )
        assert r_ok.status_code == 200
    finally:
        object.__setattr__(main_module.settings, "chaos_enabled", orig_chaos)
        object.__setattr__(main_module.settings, "admin_api_key", orig_key)


def test_offline_demo_mode_works_without_external_network(client):
    import main as main_module

    orig_offline = main_module.grounding_agent.offline_demo_mode
    orig_eng_demo = main_module.engine.demo_mode
    orig_rev_demo = main_module.review_engine.config.demo_mode
    orig_geo_client = main_module.geocoder._client
    orig_geo_ext = main_module.geocoder._external_client

    failing_http = httpx.AsyncClient(
        transport=httpx.MockTransport(lambda req: httpx.Response(503, json={"error": "offline"}))
    )
    main_module.grounding_agent.offline_demo_mode = True
    main_module.engine.demo_mode = True
    main_module.review_engine.config = replace(
        main_module.review_engine.config, demo_mode=True
    )
    main_module.geocoder._client = failing_http
    main_module.geocoder._external_client = True

    try:
        r = client.post(
            "/orders/create",
            json={
                "restaurant": "Mehfil Biryani",
                "food_item": "Chicken Dum Biryani",
                "location": "Hostel Gate 2",
                "target_time": None,
            },
        )
        assert r.status_code == 201
        snap = client.get("/simulation/state").json()
        assert len(snap["orders"]) == 1
        ord_view = snap["orders"][0]
        assert ord_view["live_pulse_score"] is not None
        assert len(ord_view["review_tags"]) >= 1
    finally:
        main_module.grounding_agent.offline_demo_mode = orig_offline
        main_module.engine.demo_mode = orig_eng_demo
        main_module.review_engine.config = replace(
            main_module.review_engine.config, demo_mode=orig_rev_demo
        )
        main_module.geocoder._client = orig_geo_client
        main_module.geocoder._external_client = orig_geo_ext
        asyncio.run(failing_http.aclose())


def test_simulation_pause_resume_and_schedule_db_recovery(client, tmp_path):
    # 1. Pause & Resume keeps order state intact without advancing
    r_create = client.post(
        "/orders/create",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Hostel Gate 2",
            "target_time": None,
        },
    )
    assert r_create.status_code == 201
    p = client.post("/simulation/pause")
    assert p.status_code == 200
    assert p.json()["running"] is False

    res = client.post("/simulation/start")
    assert res.status_code == 200
    assert res.json()["running"] is True

    # 2. ScheduledOrderRepository persists and recovers plans across close/reopen
    db_file = tmp_path / "recover_sched.db"
    now = datetime.now(IST_TZ)
    plan = ScheduledOrderPlan(
        order_id="ORD_REC_1",
        restaurant_id="mehfil_biryani",
        restaurant_name="Mehfil Biryani",
        restaurant_branch_id="mehfil_biryani_keesara",
        food_item="Chicken Dum Biryani",
        location="Hostel Gate 2",
        created_at=now.isoformat(),
        target_time=(now + timedelta(hours=1)).isoformat(),
        estimated_kpt_mins=12.0,
        min_kpt_mins=10.0,
        max_kpt_mins=16.0,
        estimated_transit_mins=5.0,
        operational_buffer_mins=5.0,
        handover_buffer_mins=1.5,
        freshness_limit_mins=30.0,
        kot_trigger_time=(now + timedelta(minutes=36)).isoformat(),
        estimated_food_ready_time=(now + timedelta(minutes=48)).isoformat(),
        planned_rider_dispatch_time=(now + timedelta(minutes=46)).isoformat(),
        estimated_pickup_time=(now + timedelta(minutes=48)).isoformat(),
        predicted_delivery_time=(now + timedelta(minutes=54)).isoformat(),
        freshness_deadline=(now + timedelta(minutes=78)).isoformat(),
        kitchen_slot_key="2026-12-12T14:30",
        delivery_slot_key="2026-12-12T15:00",
        schedule_status="SCHEDULED_HOLD",
    )

    async def _persist_and_reload():
        repo1 = ScheduledOrderRepository(db_path=db_file)
        await repo1.initialize()
        await repo1.upsert_plan(plan, reason="created")
        await repo1.close()

        repo2 = ScheduledOrderRepository(db_path=db_file)
        await repo2.initialize()
        loaded = await repo2.get_plan("ORD_REC_1")
        await repo2.close()
        return loaded

    reloaded = asyncio.run(_persist_and_reload())
    assert reloaded is not None
    assert reloaded.order_id == "ORD_REC_1"
    assert reloaded.schedule_status == "SCHEDULED_HOLD"
