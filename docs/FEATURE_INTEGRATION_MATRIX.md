# Phase 18A feature integration matrix

Classification describes the customer app on port 8173. Dashboard-only evidence does not confer customer support.

| Feature | Classification | Verification and boundary |
|---|---|---|
| Restaurants and menus | Fully backend-connected | Actual /restaurants and restaurant menu requests populated the browser checkout. Demo catalogue stays separate. |
| Search and filtering | Partially connected | Connected text filtering uses downloaded restaurant or menu records. Full local ranking, dietary and discovery filters remain demo features. |
| Campus delivery locations | Fully backend-connected | Selected an ID returned by /locations. Both parties saw the same destination. |
| Cart | Partially connected | Local single-restaurant quantities and undo. Server verifies supported items, quantity and total. No shared server cart. |
| Customization | Local demonstration only | V1 requires empty customization IDs. Paid portion verified in a local order. |
| Coupons and savings celebration | Local demonstration only | No connected discounts or savings claims. CAMPUS50 order and celebration component tested. |
| Immediate checkout | Fully backend-connected | Owned five-minute quote, simulated payment and real engine order. No payment gateway. |
| Campus Pool | Partially connected | Backend dispatch can pool orders automatically. Customer receipts omit eligibility, rider capacity, pool assignment and savings. Selection is demo only. |
| Timely and scheduled pool checkout | Blocked by backend contract | Only STANDARD and IMMEDIATE accepted by customer v1. Reverse KOT and scheduled pooling remain on the protected engine. |
| Live-Pulse | Partially connected | Backend restaurant pulse read. Review writes and eligibility require the legacy owner contract unavailable on 8173. |
| Cancellation | Partially connected | Customer cancellation request reaches engine. Immediate orders cannot be cancelled. Only scheduled holds qualify. |
| History and details | Fully backend-connected | Scoped list and detail verified through restart. Archived orders display last observed status. |
| Tracking | Partially connected | Scoped status and ETA every six seconds while active. Receipt lacks rider position, remaining distance and route version. |
| Real geographic map | Partially connected | Verified web tiles, backend pickup and destination, forced fallback and retry. No connected rider path. Native device verification pending. |
| Customer WebSocket | Blocked by backend contract | No scoped socket. Global feed denied. |
| Engineering synchronization | Fully backend-connected | Matching order, socket frames, disconnect and reconnection on 8174. |
| Combined backend regression | Broken or incomplete | One fixture-mode mismatch and two closed event-loop failures in the single-process run. Separate runs pass. |
