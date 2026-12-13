from __future__ import annotations

import asyncio
from dataclasses import dataclass
from datetime import datetime, timedelta

from config import IST_TZ
from models.responses import OrderState
from sim.state_machine import SimulationEngine

ROUTE_MEHFIL_TO_GATE2 = [
    [17.5165, 78.6272],
    [17.5198, 78.6305],
    [17.5230, 78.6338],
]
ROUTE_MEHFIL_TO_GIRLS = [
    [17.5165, 78.6272],
    [17.5192, 78.6298],
    [17.5218, 78.6325],
]
ROUTE_CREAMSTONE_TO_MAIN = [
    [17.5080, 78.6180],
    [17.5142, 78.6245],
    [17.5205, 78.6312],
]


@dataclass
class DemoScenarioOutcome:
    scenario: str
    active_algorithm: str
    orders_created: int
    riders_used: int
    pooled_orders: int
    eta_before_mins: float
    eta_after_mins: float
    freshness_violated_count: int
    notes: str


async def run_all_demo_scenarios() -> list[DemoScenarioOutcome]:
    outcomes: list[DemoScenarioOutcome] = []

    # Scenario A: Real-World Immediate Delivery
    eng_a = SimulationEngine(time_scale=10.0, demo_mode=False)
    o_a = await eng_a.create_order(
        restaurant="Mehfil Biryani",
        food_item="Chicken Dum Biryani",
        location="Hostel Gate 2",
        route_coords=ROUTE_MEHFIL_TO_GATE2,
        kpt_mins=5.0,
        freshness_limit_mins=30.0,
    )
    eta_a0 = eng_a.orders[o_a["order_id"]].live_eta_mins
    for _ in range(120):
        await eng_a.step(real_dt_seconds=1.0)
        if eng_a.orders[o_a["order_id"]].state == OrderState.DELIVERED:
            break
    snap_a = eng_a.get_snapshot()
    outcomes.append(
        DemoScenarioOutcome(
            scenario="A. Immediate Delivery",
            active_algorithm=snap_a["active_algorithm"],
            orders_created=1,
            riders_used=1,
            pooled_orders=0,
            eta_before_mins=eta_a0,
            eta_after_mins=eng_a.orders[o_a["order_id"]].live_eta_mins,
            freshness_violated_count=sum(1 for o in eng_a.orders.values() if o.freshness_violated),
            notes=f"final_state={eng_a.orders[o_a['order_id']].state.value}",
        )
    )

    # Scenario B: Intelligent Food Pooling
    eng_b = SimulationEngine(time_scale=10.0, demo_mode=False)
    b1 = await eng_b.create_order(
        restaurant="Mehfil Biryani",
        food_item="Chicken Dum Biryani",
        location="Hostel Gate 2",
        route_coords=ROUTE_MEHFIL_TO_GATE2,
        kpt_mins=8.0,
        freshness_limit_mins=30.0,
    )
    b2 = await eng_b.create_order(
        restaurant="Mehfil Biryani",
        food_item="Mutton Biryani",
        location="Girls Hostel Gate",
        route_coords=ROUTE_MEHFIL_TO_GIRLS,
        kpt_mins=8.0,
        freshness_limit_mins=30.0,
    )
    snap_b = eng_b.get_snapshot()
    active_riders_b = sum(1 for r in snap_b["riders"] if r["state"] != "IDLE")
    pooled_b = sum(1 for o in snap_b["orders"] if o["is_pooled"])
    outcomes.append(
        DemoScenarioOutcome(
            scenario="B. Intelligent Food Pooling",
            active_algorithm=snap_b["active_algorithm"],
            orders_created=2,
            riders_used=active_riders_b,
            pooled_orders=pooled_b,
            eta_before_mins=eng_b.orders[b1["order_id"]].live_eta_mins,
            eta_after_mins=eng_b.orders[b2["order_id"]].live_eta_mins,
            freshness_violated_count=0,
            notes=f"shared_rider={eng_b.orders[b2['order_id']].rider_id}, pooled={pooled_b}",
        )
    )

    # Scenario C: Timely Ordering (future lunch slot -> KOT trigger -> delivery)
    eng_c = SimulationEngine(time_scale=10.0, demo_mode=False)
    eng_c.sim_clock = datetime(2026, 12, 12, 11, 30, tzinfo=IST_TZ)
    lunch_dt = datetime(2026, 12, 12, 12, 30, tzinfo=IST_TZ)
    c1 = await eng_c.create_order(
        restaurant="Mehfil Biryani",
        food_item="Chicken Dum Biryani",
        location="Hostel Gate 2",
        target_time=lunch_dt,
        route_coords=ROUTE_MEHFIL_TO_GATE2,
        kpt_mins=10.0,
        freshness_limit_mins=30.0,
    )
    c_rec = eng_c.orders[c1["order_id"]]
    initial_state_c = c_rec.state.value
    eta_c0 = c_rec.live_eta_mins
    while eng_c.sim_clock < lunch_dt + timedelta(minutes=15):
        await eng_c.step(real_dt_seconds=1.0)
        if c_rec.state == OrderState.DELIVERED:
            break
    snap_c = eng_c.get_snapshot()
    outcomes.append(
        DemoScenarioOutcome(
            scenario="C. Timely Ordering",
            active_algorithm=snap_c["active_algorithm"],
            orders_created=1,
            riders_used=1,
            pooled_orders=0,
            eta_before_mins=eta_c0,
            eta_after_mins=c_rec.live_eta_mins,
            freshness_violated_count=1 if c_rec.freshness_violated else 0,
            notes=f"initial={initial_state_c}, kot_fired={c_rec.kot_fired}, final={c_rec.state.value}",
        )
    )

    # Scenario D: Dynamic Traffic & Kitchen Delay
    eng_d = SimulationEngine(time_scale=10.0, demo_mode=False)
    d1 = await eng_d.create_order(
        restaurant="Mehfil Biryani",
        food_item="Chicken Dum Biryani",
        location="Hostel Gate 2",
        route_coords=ROUTE_MEHFIL_TO_GATE2,
        kpt_mins=6.0,
        freshness_limit_mins=35.0,
    )
    d_ord = eng_d.orders[d1["order_id"]]
    eta_d0 = d_ord.live_eta_mins
    d_rid = d_ord.rider_id
    await eng_d.inject_traffic_jam(d_rid, eng_d.riders[d_rid].route_version, 0, 3.0)
    await eng_d.inject_kitchen_delay(d1["order_id"], 8.0)
    eta_d1 = d_ord.live_eta_mins
    snap_d = eng_d.get_snapshot()
    outcomes.append(
        DemoScenarioOutcome(
            scenario="D. Dynamic Traffic & Kitchen Delay",
            active_algorithm=snap_d["active_algorithm"],
            orders_created=1,
            riders_used=1,
            pooled_orders=0,
            eta_before_mins=eta_d0,
            eta_after_mins=eta_d1,
            freshness_violated_count=0,
            notes=f"traffic_mult=3.0, delay=+8.0m, eta_delta=+{round(eta_d1 - eta_d0, 2)}m",
        )
    )

    # Scenario E: Freshness-Sensitive Order & Surge Demand (>=4 orders -> GBFS)
    eng_e = SimulationEngine(time_scale=10.0, demo_mode=False, gbfs_order_threshold=4)
    for i in range(3):
        await eng_e.create_order(
            restaurant="Mehfil Biryani",
            food_item="Chicken Dum Biryani",
            location=f"Hostel Gate {(i % 2) + 1}",
            route_coords=ROUTE_MEHFIL_TO_GATE2,
            kpt_mins=8.0,
            freshness_limit_mins=30.0,
        )
    ice_res = await eng_e.create_order(
        restaurant="Cream Stone",
        food_item="Belgian Chocolate Ice Cream",
        location="Main Academic Block Gate",
        route_coords=ROUTE_CREAMSTONE_TO_MAIN,
        kpt_mins=3.0,
        freshness_limit_mins=8.0,
    )
    snap_e = eng_e.get_snapshot()
    ice_ord = eng_e.orders[ice_res["order_id"]]
    outcomes.append(
        DemoScenarioOutcome(
            scenario="E. Freshness-Sensitive + Surge GBFS",
            active_algorithm=snap_e["active_algorithm"],
            orders_created=4,
            riders_used=sum(1 for r in snap_e["riders"] if r["state"] != "IDLE"),
            pooled_orders=sum(1 for o in snap_e["orders"] if o["is_pooled"]),
            eta_before_mins=ice_ord.live_eta_mins,
            eta_after_mins=ice_ord.live_eta_mins,
            freshness_violated_count=sum(1 for o in eng_e.orders.values() if o.freshness_violated),
            notes=f"ice_cream_rider={ice_ord.rider_id}, ice_pooled={ice_ord.is_pooled}, algo={snap_e['active_algorithm']}",
        )
    )

    return outcomes


def main() -> None:
    results = asyncio.run(run_all_demo_scenarios())
    for r in results:
        print(
            f"{r.scenario} | algo={r.active_algorithm} | orders={r.orders_created} "
            f"| riders={r.riders_used} | pooled={r.pooled_orders} "
            f"| eta {r.eta_before_mins}->{r.eta_after_mins}m | {r.notes}"
        )


if __name__ == "__main__":
    main()
