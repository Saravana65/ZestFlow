# Customer v1

POST /v1/customer/session establishes an anonymous session. POST /v1/customer/quotes accepts this JSON

    {"restaurant_id":"REST_MEHFIL","location_id":"LOC_HOSTEL_GATE_2","items":[{"menu_item_id":"ITEM_MEHFIL_CHICKEN_BIRYANI","quantity":2},{"menu_item_id":"ITEM_MEHFIL_PANEER_BIRYANI","quantity":1}]}

Send the same cart under cart, the returned quote_id and payment (Demo UPI, Demo Card, Demo Wallet or Demo Cash on Delivery) to POST /v1/customer/orders with Idempotency-Key. GET /v1/customer/orders lists owned orders. Append /{oid} for detail or /{oid}/cancel for POST cancellation.

One available restaurant and one listed campus location are required. Limit ten distinct rows, ten portions per row and twenty total. No paid options exist. customization_ids must be empty. Instructions and extra fields are rejected. STANDARD and IMMEDIATE are the only supported mode and timing. Errors include 401 expired session, 404 inaccessible order, 409 conflict, 410 expired quote, 422 malformed cart and 503 pending reconciliation.

One batch goes through the original grounding and engine pipeline. Each menu estimate describes a dish, with no serial per-portion throughput model. Parallel preparation is a simulation assumption. The slowest dish supplies the representative engine item and maximum preparation estimate. The shortest freshness limit applies to the whole batch. The engine retains its KOT, pickup, readiness, rider, freshness and ETA logic. The dashboard has a single representative dish, while the receipt contains every line.
