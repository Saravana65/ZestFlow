# Reorder Flow (`services/reorderService.ts` & `components/orders/ReorderConfirmationSheet.tsx`)

- `prepareReorder(order, activeCartRestaurantId)` validates current restaurant availability, item availability, and customization option validity, recalculating current prices without copying old coupons, quotes, or timestamps.
- `ReorderConfirmationSheet` displays available items, unavailable items, price changes, and cart-conflict replacement warnings before modifying `useCartStore`.
