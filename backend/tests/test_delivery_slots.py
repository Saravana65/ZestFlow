from __future__ import annotations

import asyncio
from datetime import datetime, timedelta

import pytest

from config import IST_TZ
from core.delivery_slots import DeliverySlotConflictError, DeliverySlotManager
from core.kitchen_capacity import KitchenCapacityManager


@pytest.mark.asyncio
async def test_concurrent_delivery_slot_reservation_prevents_overbooking():
    kcap = KitchenCapacityManager(default_capacity=10, slot_minutes=15)
    slots = DeliverySlotManager(kitchen_capacity=kcap, slot_minutes=15, default_rider_slot_capacity=2)

    target = datetime(2026, 12, 12, 13, 0, tzinfo=IST_TZ)
    kot = target - timedelta(minutes=20)

    results = await asyncio.gather(
        slots.reserve_slot("ORD_1", "Mehfil Biryani", target, kot),
        slots.reserve_slot("ORD_2", "Mehfil Biryani", target, kot),
        slots.reserve_slot("ORD_3", "Mehfil Biryani", target, kot),
        return_exceptions=True,
    )
    successes = [r for r in results if not isinstance(r, Exception)]
    failures = [r for r in results if isinstance(r, DeliverySlotConflictError)]
    assert len(successes) == 2
    assert len(failures) == 1
    assert len(failures[0].alternative_slots) >= 1

    await slots.release_order("ORD_1")
    d3, _ = await slots.reserve_slot("ORD_3", "Mehfil Biryani", target, kot)
    assert d3 == successes[0][0]
