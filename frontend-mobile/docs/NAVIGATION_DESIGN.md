# Bottom & Feed Navigation Design

## Bottom Tab Bar (`app/(tabs)/_layout.tsx`)

- **Tabs**: `Home`, `Food`, `Orders`, `Profile` (no unrelated grocery or fintech tabs).
- **Styling**: `height: 60dp + insets.bottom`, `backgroundColor: #FFFFFF`, `1dp` `#E9E9EB` top border, subtle `shadows.sm` elevation.
- **Active / Inactive Tint**: `#FC8019` active, `#7E808C` inactive.
- **Haptic Feedback**: `tabPress` listener triggers subtle `useHaptics().selection()`.

## Homepage Navigation Targets

- `DeliveryHeader` location press → `/location`
- `DeliveryHeader` profile icon → `/(tabs)/profile`
- `AnimatedSearchBar`, `PromotionCarousel`, `FoodCategorySection` → `/search`
- `RestaurantCard` → `/restaurant/[id]`
- `PopularDishCard` → `/restaurant/[restaurantId]` (and `ADD` stepper updates `useCartStore`)
