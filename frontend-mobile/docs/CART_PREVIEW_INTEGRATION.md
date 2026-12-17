# Cart Preview Integration (`AnimatedAddButton.tsx`, `StickyCartPreview.tsx`, `useCartStore.ts`)

- **Synchronization**: `AnimatedAddButton`, `PopularDishCard`, `DishSearchCard`, `DishDetails`, `StickyCartPreview`, and `app/cart.tsx` all read/write `useCartStore`.
- **Single-Restaurant Guard**: `tryAddItem(foodItem)` detects when a user attempts to add an item from a different restaurant and triggers a `"Replace cart item?"` confirmation `BottomSheet` instead of silently overwriting the cart.
- **Availability Guard**: Unavailable/sold-out dishes and closed restaurants disable ordering controls (`SOLD OUT` / `UNAVAILABLE`).
- **StickyCartPreview**: Displays total quantity, subtotal, and source restaurant name without fabricating delivery fees.
