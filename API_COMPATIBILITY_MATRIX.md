# API compatibility matrix

| Capability | Contract |
| --- | --- |
| Catalogue | GET /restaurants, /restaurants/{id}, /restaurants/{id}/menu, /locations, /categories and /search |
| Checkout | /v1/customer/session, /options, /quotes and /orders |
| Pricing and item options | Server-authoritative coupons, validation, quantities and supported customization IDs |
| Time and pool | Server-issued time slots, explicit standard or eligible campus pooling preference |
| Owned orders | GET /v1/customer/orders and /orders/{id} within the customer prefix |
| Lifecycle operations | Owned /cancel and /reviews, subject to order state |
| Updates | Owned /events WebSocket and detail polling, ETA and rider positions when available |
| Engineering | Existing /simulation/state and /ws/simulation on the separate loopback listener |

The backend catalogue and fictional Expo Demo Mode catalogue remain separate. An accepted pool preference does not establish that a compatible assignment occurred.
