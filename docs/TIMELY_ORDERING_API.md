# ZestFlow — Proposed Timely Ordering API Reference

> **Contract Status**: All 10 Phase 1–4 endpoints and `WS /ws/simulation` (`contracts/simulation.schema.json`) remain **completely unchanged**. The 6 endpoints below are **proposed additions** ready for frontend coordination.

## 1. `GET /scheduling/slots`
- **Query Params:** `restaurant` (required), `horizon_hours` (`1..24`, default `4`), `estimated_lead_mins` (default `15`).
- **Response (`200 OK`):**
```json
{
  "restaurant": "Mehfil Biryani",
  "slot_minutes": 15,
  "sim_time": "2026-12-12T12:00:00+05:30",
  "slots": [
    {
      "slot_key": "2026-12-12T12:15:00+05:30",
      "slot_start": "2026-12-12T12:15:00+05:30",
      "slot_end": "2026-12-12T12:30:00+05:30",
      "max_capacity": 15,
      "reserved_count": 0,
      "remaining_capacity": 15,
      "kitchen_remaining_capacity": 12,
      "available": true,
      "campus_break_tag": null
    }
  ]
}
```

## 2. `GET /scheduling/kitchen-capacity`
- **Query Params:** `restaurant` (required), `slot_time` (optional ISO 8601).
- **Response (`200 OK`):** Returns active orders, waiting scheduled orders, slot workload, available capacity, active delay minutes, and `is_simulation_parameter: true`.

## 3. `GET /scheduling/orders/{order_id}`
- **Response (`200 OK` / `404 Not Found`):** Returns `plan` (`ScheduledOrderPlan`), live piecewise `eta` (`DynamicETABreakdown`), and `prediction` (`DeliveryPrediction` risk category & slack).

## 4. `POST /scheduling/estimate`
- **Request:** `{"restaurant": "...", "food_item": "...", "location": "...", "target_time": "..." | null}`
- **Response (`200 OK`):** Dry-run feasibility, `kot_trigger_time`, `estimated_food_ready_time`, `planned_rider_dispatch_time`, `predicted_delivery_time`, `kitchen_slot_available`, `delivery_slot_available`, and `alternative_slots`.

## 5. `POST /scheduling/reschedule`
- **Request:** `{"order_id": "ORD_101", "new_target_time": "2026-12-12T13:30:00+05:30"}`
- **Status Codes:** `200 OK`, `404 Not Found`, `409 Conflict` (after KOT fired or slot full), `422 Unprocessable Entity` (past/impossible deadline).

## 6. `POST /scheduling/cancel`
- **Request:** `{"order_id": "ORD_101", "reason": "Student changed plan"}`
- **Status Codes:** `200 OK` (releases kitchen & delivery slot reservations), `404 Not Found`, `409 Conflict` (already delivered/cancelled).
