# Cart Persistence & Migration (`stores/useCartStore.ts`)

- Persisted under `zestflow-cart-store` (`version: 2`) in `AsyncStorage`.
- `migratePersistedCartState()` upgrades Phase 1–7 non-customized `{ id, foodItem, quantity }` entries into `CustomizedCartItem` lines, refreshes catalogue references via `demoRepository.getFoodItemById()`, enforces the single-restaurant rule, and recalculates line totals.
