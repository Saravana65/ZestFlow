from __future__ import annotations

from datetime import datetime, timedelta

import pytest

from config import IST_TZ
from core.kitchen_capacity import KitchenCapacityError, KitchenCapacityManager


def test_kitchen_capacity_enforces_slot_limits_and_offers_alternatives():
    mgr = KitchenCapacityManager(default_capacity=2, slot_minutes=15)
    mgr.configure_restaurant("Mehfil Biryani", max_concurrent_capacity=2)
    kot_dt = datetime(2026, 12, 12, 12, 30, tzinfo=IST_TZ)

    k1 = mgr.reserve_slot("Mehfil Biryani", kot_dt, "ORD_1")
    k2 = mgr.reserve_slot("Mehfil Biryani", kot_dt, "ORD_2")
    assert k1 == k2

    with pytest.raises(KitchenCapacityError) as exc_info:
        mgr.reserve_slot("Mehfil Biryani", kot_dt, "ORD_3")
    assert len(exc_info.value.alternative_slots) >= 1

    mgr.release_order("ORD_1")
    k3 = mgr.reserve_slot("Mehfil Biryani", kot_dt, "ORD_3")
    assert k3 == k1

    status = mgr.get_status("Mehfil Biryani", kot_dt)
    assert status.scheduled_workload == 2
    assert status.available_slots == 0
    assert status.is_simulation_parameter is True
