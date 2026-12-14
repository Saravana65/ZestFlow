"""Phase 10A.5A: Kitchen Pulse consistency, complete timely delivery lifecycle, and GBFS surge verification."""

from __future__ import annotations

from datetime import datetime, timedelta
from pathlib import Path
import sys
import uuid

from fastapi.testclient import TestClient
import pytest

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import main as main_module  # noqa: E402
from models.responses import OrderState  # noqa: E402


@pytest.fixture
def isolated_review_db(tmp_path: Path):
    original_rev_path = main_module.review_repository.db_path
    original_cache_path = main_module.cache_manager.db_path
    main_module.review_repository.db_path = tmp_path / "phase10a5a_reviews.db"
    main_module.cache_manager.db_path = tmp_path / "phase10a5a_cache.db"
    try:
        yield
    finally:
        main_module.review_repository.db_path = original_rev_path
        main_module.cache_manager.db_path = original_cache_path


@pytest.mark.asyncio
async def test_complete_timely_delivery_lifecycle_and_punctuality() -> None:
    await main_module.engine.reset()
    sim_start = main_module.engine.sim_clock
    target_dt = sim_start + timedelta(minutes=35)
    created = await main_module.engine.create_order(
        restaurant="Mehfil Biryani",
        food_item="Chicken Dum Biryani",
        location="Hostel Gate 2",
        target_time=target_dt,
        route_coords=[
            [17.5190, 78.6300],
            [17.5200, 78.6310],
            [17.5210, 78.6320],
        ],
        kpt_mins=14.0,
        freshness_limit_mins=35.0,
    )
    oid = created["order_id"]
    rec = main_module.engine.orders[oid]
    assert rec.state == OrderState.SCHEDULED_HOLD

    seen_states: list[str] = [rec.state.value]
    assigned_rider_id: str | None = None
    # At 10x time scale, 1 real step(1.0) advances 10 sim seconds (6 steps = 1 sim min)
    for _ in range(360):
        await main_module.engine.step(1.0)
        if rec.rider_id and not assigned_rider_id:
            assigned_rider_id = rec.rider_id
        if rec.state.value != seen_states[-1]:
            seen_states.append(rec.state.value)
        if rec.state == OrderState.DELIVERED:
            break

    assert OrderState.SCHEDULED_HOLD.value in seen_states
    assert OrderState.KOT_FIRED_PREPARING.value in seen_states
    assert OrderState.OUT_FOR_DELIVERY.value in seen_states
    assert rec.state == OrderState.DELIVERED
    assert assigned_rider_id is not None
    assert rec.delivered_dt is not None
    assert rec.target_time is not None

    deviation_mins = (rec.delivered_dt - rec.target_time).total_seconds() / 60.0
    print(f"TIMELY_LIFECYCLE target={rec.target_time.isoformat()} delivered={rec.delivered_dt.isoformat()} deviation_mins={deviation_mins:.2f}")
    # With 5.0m operational buffer + 1.5m gate handover margin and 0 traffic delay,
    # zero-delay delivery arrives ~6.5m before target (within -8.0..+5.0m envelope).
    assert -8.0 <= deviation_mins <= 5.0


@pytest.mark.asyncio
async def test_gbfs_surge_switch_and_recovery_to_astar() -> None:
    await main_module.engine.reset()
    assert main_module.engine.get_snapshot()["active_algorithm"] == "A_STAR"

    short_route = [[17.5190, 78.6300], [17.5200, 78.6310], [17.5210, 78.6320]]
    order_ids: list[str] = []
    for i in range(4):
        res = await main_module.engine.create_order(
            restaurant="Mehfil Biryani",
            food_item="Chicken Dum Biryani",
            location="Hostel Gate 2",
            route_coords=short_route,
            kpt_mins=2.0,
            freshness_limit_mins=35.0,
        )
        order_ids.append(res["order_id"])

    surge_snap = main_module.engine.get_snapshot()
    assert surge_snap["active_algorithm"] == "GREEDY_BEST_FIRST"
    for oid in order_ids:
        assert main_module.engine.orders[oid].freshness_limit_mins == 35.0

    # Step until all orders deliver and algorithm recovers to A_STAR
    for _ in range(240):
        await main_module.engine.step(1.0)
        if all(main_module.engine.orders[oid].state == OrderState.DELIVERED for oid in order_ids):
            break

    recovered_snap = main_module.engine.get_snapshot()
    assert all(main_module.engine.orders[oid].state == OrderState.DELIVERED for oid in order_ids)
    assert recovered_snap["active_algorithm"] == "A_STAR"


def test_kitchen_pulse_matches_verified_reviews(isolated_review_db: None) -> None:
    sess_headers = {"X-Customer-Session": "sess-pulse-sync-1"}
    with TestClient(main_module.app) as client:
        client.post("/simulation/reset")

        # Initial counts before submitting reviews
        revs_before = client.get("/restaurants/REST_MEHFIL/reviews").json()["total"]
        p0 = client.get("/restaurants/REST_MEHFIL/pulse").json()
        p0_eligible = p0["eligible_count"]

        # Create immediate order with short route and deliver it
        created = client.post(
            "/orders/create",
            headers=sess_headers,
            json={
                "restaurant_id": "REST_MEHFIL",
                "menu_item_id": "ITEM_MEHFIL_CHICKEN_BIRYANI",
                "location_id": "LOC_HOSTEL_GATE_2",
                "route_coords": [[17.5190, 78.6300], [17.5200, 78.6310], [17.5210, 78.6320]],
            },
        )
        assert created.status_code == 201
        oid = created.json()["order_id"]

        # Fast-forward engine cleanly inside TestClient's event loop
        async def _deliver() -> None:
            for _ in range(240):
                await main_module.engine.step(1.0)
                if main_module.engine.orders[oid].state == OrderState.DELIVERED:
                    break

        assert client.portal is not None
        client.portal.call(_deliver)
        assert main_module.engine.orders[oid].state == OrderState.DELIVERED

        # Submit both FOOD_ITEM and RESTAURANT reviews
        uid = uuid.uuid4().hex[:8]
        r_food = client.post(
            f"/orders/{oid}/reviews",
            headers=sess_headers,
            json={
                "review_scope": "FOOD_ITEM",
                "rating": 5,
                "review_text": f"Phase 10A.5A verified biryani review {uid}: arrived piping hot with great spice balance.",
            },
        )
        assert r_food.status_code == 201, r_food.text
        r_rest = client.post(
            f"/orders/{oid}/reviews",
            headers=sess_headers,
            json={
                "review_scope": "RESTAURANT",
                "rating": 5,
                "review_text": f"Phase 10A.5A verified restaurant review {uid}: punctual kitchen handoff and sturdy boxes.",
            },
        )
        assert r_rest.status_code == 201, r_rest.text

        revs = client.get("/restaurants/REST_MEHFIL/reviews").json()
        pulse = client.get("/restaurants/REST_MEHFIL/pulse").json()
        assert revs["total"] == revs_before + 2
        assert pulse["eligible_count"] == revs["total"]
        assert pulse["live_pulse_score"] is not None
        assert pulse["confidence"] != "INSUFFICIENT_DATA"
