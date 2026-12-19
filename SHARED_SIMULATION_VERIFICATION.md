# Shared simulation verification

Run `python docs/benchmarks/verify_shared_demo.py` while the shared demo is up. It creates one simulated order with a discounted multi-item quote, replays its idempotency key, and checks the same order ID through customer checkout, engineering state and the customer WebSocket.

The first measured run matched `ORD_7a188e5852f0b6bf6d2d817b`. Customer state was RIDER_WAITING_AT_RESTAURANT, ETA 16.02 minutes and discount 6000 paise. The verification also checked denied engineering routes and an unauthenticated order request.
