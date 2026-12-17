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
    print(
        f"SCENARIO normal_traffic target={rec.target_time.isoformat()} "
        f"delivered={rec.delivered_dt.isoformat()} deviation_mins={deviation_mins:.2f} "
        f"freshness_rem={rec.freshness_remaining_mins:.2f} punctual={-5.0 <= deviation_mins <= 5.0}"
    )
    assert -5.0 <= deviation_mins <= 5.0


async def _run_order_to_delivery(order_id: str, max_steps: int = 480) -> None:
    rec = main_module.engine.orders[order_id]
    for _ in range(max_steps):
        await main_module.engine.step(1.0)
        if rec.state == OrderState.DELIVERED:
            break


@pytest.mark.asyncio
async def test_timely_delivery_disruption_and_multi_order_scenarios() -> None:
    route_normal = [[17.5190, 78.6300], [17.5210, 78.6320], [17.5230, 78.6340]]

    # 1. Moderate traffic conditions (2.5x traffic on route) -> consumes buffer, still punctual
    await main_module.engine.reset()
    t_mod = main_module.engine.sim_clock + timedelta(minutes=35)
    o_mod = await main_module.engine.create_order(
        restaurant="Mehfil Biryani",
        food_item="Chicken Dum Biryani",
        location="Hostel Gate 2",
        target_time=t_mod,
        route_coords=route_normal,
        kpt_mins=14.0,
        freshness_limit_mins=35.0,
        initial_traffic_multipliers=[2.5, 2.5],
    )
    await _run_order_to_delivery(o_mod["order_id"])
    r_mod = main_module.engine.orders[o_mod["order_id"]]
    assert r_mod.state == OrderState.DELIVERED and r_mod.delivered_dt is not None
    dev_mod = (r_mod.delivered_dt - t_mod).total_seconds() / 60.0
    print(
        f"SCENARIO moderate_traffic target={t_mod.isoformat()} delivered={r_mod.delivered_dt.isoformat()} "
        f"deviation_mins={dev_mod:.2f} freshness_rem={r_mod.freshness_remaining_mins:.2f} "
        f"punctual={-5.0 <= dev_mod <= 5.0}"
    )
    assert -5.0 <= dev_mod <= 5.0
    assert not r_mod.freshness_violated

    # 2. Moderate kitchen preparation delay (+3.0m after KOT) -> consumes buffer, still punctual
    await main_module.engine.reset()
    t_kpt = main_module.engine.sim_clock + timedelta(minutes=35)
    o_kpt = await main_module.engine.create_order(
        restaurant="Mehfil Biryani",
        food_item="Chicken Dum Biryani",
        location="Hostel Gate 2",
        target_time=t_kpt,
        route_coords=route_normal,
        kpt_mins=14.0,
        freshness_limit_mins=35.0,
    )
    rec_kpt = main_module.engine.orders[o_kpt["order_id"]]
    delay_applied = False
    for _ in range(420):
        await main_module.engine.step(1.0)
        if rec_kpt.kot_fired and not delay_applied:
            await main_module.engine.inject_kitchen_delay(o_kpt["order_id"], 3.0)
            delay_applied = True
        if rec_kpt.state == OrderState.DELIVERED:
            break
    assert rec_kpt.state == OrderState.DELIVERED and rec_kpt.delivered_dt is not None
    dev_kpt = (rec_kpt.delivered_dt - t_kpt).total_seconds() / 60.0
    print(
        f"SCENARIO kitchen_delay_3m target={t_kpt.isoformat()} delivered={rec_kpt.delivered_dt.isoformat()} "
        f"deviation_mins={dev_kpt:.2f} freshness_rem={rec_kpt.freshness_remaining_mins:.2f} "
        f"punctual={-5.0 <= dev_kpt <= 5.0}"
    )
    assert -5.0 <= dev_kpt <= 5.0
    assert not rec_kpt.freshness_violated

    # 3. Early arrival conditions (fast 4m KPT, short route) -> punctual without artificial holding
    await main_module.engine.reset()
    t_early = main_module.engine.sim_clock + timedelta(minutes=25)
    o_early = await main_module.engine.create_order(
        restaurant="Cream Stone",
        food_item="Belgian Dark Chocolate",
        location="Hostel Gate 2",
        target_time=t_early,
        route_coords=[[17.5190, 78.6300], [17.5195, 78.6305]],
        kpt_mins=4.0,
        freshness_limit_mins=20.0,
    )
    await _run_order_to_delivery(o_early["order_id"])
    r_early = main_module.engine.orders[o_early["order_id"]]
    assert r_early.state == OrderState.DELIVERED and r_early.delivered_dt is not None
    dev_early = (r_early.delivered_dt - t_early).total_seconds() / 60.0
    print(
        f"SCENARIO early_arrival target={t_early.isoformat()} delivered={r_early.delivered_dt.isoformat()} "
        f"deviation_mins={dev_early:.2f} freshness_rem={r_early.freshness_remaining_mins:.2f} "
        f"punctual={-5.0 <= dev_early <= 5.0}"
    )
    assert -5.0 <= dev_early <= 5.0
    assert not r_early.freshness_violated

    # 4. Severe disruption (+10m kitchen delay exceeding buffer) -> genuinely late (> +5.0m)
    await main_module.engine.reset()
    t_sev = main_module.engine.sim_clock + timedelta(minutes=35)
    o_sev = await main_module.engine.create_order(
        restaurant="Mehfil Biryani",
        food_item="Chicken Dum Biryani",
        location="Hostel Gate 2",
        target_time=t_sev,
        route_coords=route_normal,
        kpt_mins=14.0,
        freshness_limit_mins=35.0,
    )
    rec_sev = main_module.engine.orders[o_sev["order_id"]]
    sev_applied = False
    for _ in range(480):
        await main_module.engine.step(1.0)
        if rec_sev.kot_fired and not sev_applied:
            await main_module.engine.inject_kitchen_delay(o_sev["order_id"], 10.0)
            sev_applied = True
        if rec_sev.state == OrderState.DELIVERED:
            break
    assert rec_sev.state == OrderState.DELIVERED and rec_sev.delivered_dt is not None
    dev_sev = (rec_sev.delivered_dt - t_sev).total_seconds() / 60.0
    print(
        f"SCENARIO severe_delay_10m target={t_sev.isoformat()} delivered={rec_sev.delivered_dt.isoformat()} "
        f"deviation_mins={dev_sev:.2f} freshness_rem={rec_sev.freshness_remaining_mins:.2f} "
        f"punctual={-5.0 <= dev_sev <= 5.0}"
    )
    assert dev_sev > 5.0

    # 5. Multiple simultaneous scheduled orders -> both delivered punctually
    await main_module.engine.reset()
    t_s1 = main_module.engine.sim_clock + timedelta(minutes=32)
    t_s2 = main_module.engine.sim_clock + timedelta(minutes=35)
    o_s1 = await main_module.engine.create_order(
        restaurant="Mehfil Biryani",
        food_item="Chicken Dum Biryani",
        location="Hostel Gate 2",
        target_time=t_s1,
        route_coords=route_normal,
        kpt_mins=14.0,
        freshness_limit_mins=35.0,
    )
    o_s2 = await main_module.engine.create_order(
        restaurant="Pista House",
        food_item="Chicken Haleem",
        location="Main Academic Block Gate",
        target_time=t_s2,
        route_coords=route_normal,
        kpt_mins=14.0,
        freshness_limit_mins=35.0,
    )
    for _ in range(420):
        await main_module.engine.step(1.0)
        if (
            main_module.engine.orders[o_s1["order_id"]].state == OrderState.DELIVERED
            and main_module.engine.orders[o_s2["order_id"]].state == OrderState.DELIVERED
        ):
            break
    for idx, (oid_s, t_s) in enumerate(((o_s1["order_id"], t_s1), (o_s2["order_id"], t_s2)), start=1):
        rec_s = main_module.engine.orders[oid_s]
        assert rec_s.state == OrderState.DELIVERED and rec_s.delivered_dt is not None
        dev_s = (rec_s.delivered_dt - t_s).total_seconds() / 60.0
        print(
            f"SCENARIO multi_sched_{idx} target={t_s.isoformat()} delivered={rec_s.delivered_dt.isoformat()} "
            f"deviation_mins={dev_s:.2f} freshness_rem={rec_s.freshness_remaining_mins:.2f} "
            f"punctual={-5.0 <= dev_s <= 5.0}"
        )
        assert -5.0 <= dev_s <= 5.0
        assert not rec_s.freshness_violated
    await main_module.routing_provider.aclose()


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
