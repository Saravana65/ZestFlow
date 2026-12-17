# Homepage Design (`app/(tabs)/home.tsx`)

## Section Composition

The homepage uses a coordinated `Animated.ScrollView` with `stickyHeaderIndices={[1]}` so the search bar pins cleanly as the user scrolls past `DeliveryHeader`:

1. **DeliveryHeader** (`components/home/DeliveryHeader.tsx`): Displays `selectedLocation` from `useLocationStore`, chevron indicator, and Profile button.
2. **Sticky AnimatedSearchBar** (`components/home/AnimatedSearchBar.tsx`): Rotating placeholder suggestions (`Biryani`, `Pizza`, `Burgers`, `Dosa`, `Ice Cream`, `restaurants`), paused when unfocused or when reduced-motion is enabled.
3. **PromotionCarousel** (`components/home/PromotionCarousel.tsx`): Horizontal snap carousel (`2.1` banner aspect ratio) with pagination dots and touch-pausing autoplay.
4. **FoodCategorySection** (`components/home/FoodCategorySection.tsx`): Circular studio dish imagery (`70dp`) in a horizontal discovery strip.
5. **StudentCollectionsBanner** (`components/home/StudentCollectionsBanner.tsx`): Subtle demo preview tiles for Campus Pool and Schedule Lunch.
6. **RestaurantSection** (`components/home/RestaurantSection.tsx`): Horizontal snapping restaurant carousels (`Top Restaurants Near You`, `Popular Around Campus`, `Quick Delivery & Affordable`), each filtering distinct demonstration subsets.
7. **PopularDishesSection** (`components/home/PopularDishesSection.tsx`): Horizontal quick-add dish cards (`PopularDishCard`) wired to `useCartStore`.
