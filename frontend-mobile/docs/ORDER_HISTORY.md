# Order History & Details (`app/(tabs)/orders.tsx` & `app/orders/[id].tsx`)

- **Search & Filters**: Search by restaurant name, dish name, or order ID; filter by `All`, `Active`, `Scheduled`, `Delivered`, `Cancelled`; sort by `Newest`, `Active First`, or `Oldest`.
- **Order Details**: Displays immutable delivery, timing, item, and bill snapshots.
- **Local Cancellation**: Allowed only for `SCHEDULED_HOLD`, `ORDER_PLACED`, and `ORDER_CONFIRMED`; persists `cancelledAtIso` and `cancellationReason`, stops tracking progression, blocks review eligibility, and releases local scheduled slot capacity.
