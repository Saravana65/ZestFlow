# ZestFlow — Simulated Kitchen Capacity & Delivery Slots (`backend/core/kitchen_capacity.py`, `delivery_slots.py`)

## Kitchen Capacity Model

- Each restaurant tracks `max_concurrent_capacity` (default `12`), active cooking orders, waiting scheduled orders, active delay state, and 15-minute slot workloads.
- Capacities are **explicit simulation parameters** (`is_simulation_parameter: true`), not live POS feeds from real restaurants.
- When demand exceeds a preparation slot, `KitchenCapacityError` rejects impossible reservations and searches forward/nearby slots to propose valid `alternative_slots` without breaking food freshness limits.

## Concurrent Delivery Slot Protection

- `DeliverySlotManager` wraps slot verification and reservation inside an `asyncio.Lock`, checking both campus rider slot capacity and the paired restaurant kitchen prep slot atomically.
- Concurrent requests competing for the final remaining capacity slot cannot double-book; rejected requests receive HTTP `409 Conflict` with alternative slot keys.
- Cancelled or delivered orders immediately release reserved capacity.
