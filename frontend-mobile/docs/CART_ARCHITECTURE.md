# Cart Architecture (`app/cart.tsx` & `stores/useCartStore.ts`)

- **Line Identity**: `line-${foodItem.id}::${canonicalCustomizationKey}` (sorted group/option IDs) so identical selections merge regardless of click order, while different customizations remain separate cart lines.
- **Single-Restaurant Guard**: `tryAddItem` returns `different_restaurant` without mutating the cart, prompting `"Replace cart items?"` with `Keep existing cart` / `Replace cart`.
- **Preparation for Future Phases**: Stores `deliveryDraft` (`immediate` / `scheduled`, `deliveryInstructions`) and `cookingInstructions` locally.

## Phase 9 Hand-off to Checkout & Orders

- `useCartStore` remains the single source of truth during checkout editing (`DeliveryInstructions`, `CookingInstructions`, `CouponCard`).
- `placeSimulatedOrder` awaits `useOrderStore.addOrder(order)` before calling `useCartStore.clearCart()`, ensuring cart items are preserved if payment fails/cancels or local storage fails.
