# Asset Sources & Licensing

## Bundled Food, Restaurant, Category & Banner Assets

All Phase 3 homepage imagery is locally bundled inside `assets/images/` using static `require(...)` imports so the application renders cleanly offline without relying on remote Unsplash URLs or proprietary third-party APK assets.

| Folder | Files | Origin / License |
| :--- | :--- | :--- |
| `assets/images/banners/` | `campus-lunch.jpg`, `biryani-fest.jpg`, `pizza-night.jpg` | AI-generated original prototype food photography (royalty-free, project-owned) |
| `assets/images/restaurants/` | `saffron-biryani.jpg`, `hearth-pizza.jpg`, `dakshin-dosa.jpg`, `wok-express.jpg` | AI-generated original prototype food photography (royalty-free, project-owned) |
| `assets/images/categories/` | `biryani.jpg`, `pizza.jpg`, `burger.jpg`, `dosa.jpg`, `chinese.jpg`, `desserts.jpg` | AI-generated original prototype studio dish photography (royalty-free, project-owned) |
| `assets/images/food/` | `dum-biryani.jpg`, `pesto-pizza.jpg`, `masala-dosa.jpg`, `hakka-bowl.jpg`, `double-burger.jpg`, `choco-lava.jpg` | AI-generated original prototype dish photography (royalty-free, project-owned) |

## Category Asset Strategy (Phase 4 Update)

- **6 Unique Studio Photos**: `Biryani`, `Pizza`, `Burger`, `Dosa`, `Chinese`, and `Desserts` use their dedicated generated studio photos in `assets/images/categories/`.
- **15 Icon-Backed Categories**: `Idli`, `Momos`, `Shawarma`, `Rolls`, `North Indian`, `South Indian`, `Punjabi`, `Thali`, `Sandwiches`, `Fried Chicken`, `Ice Cream`, `Cakes`, `Tea`, `Coffee`, and `Healthy Meals` render culinary vector icons (`@expo/vector-icons` `MaterialCommunityIcons`) on a `#FFF3E8` circular backdrop so unrelated categories never reuse `biryani.jpg` (additional image generation was blocked by `429 RESOURCE_EXHAUSTED` quota on `gemini-nano-banana-3`).

## Fallback Strategy

`FoodImage` (`components/food/FoodImage.tsx`) configures `cachePolicy="memory-disk"` and falls back to `assets/images/food/dum-biryani.jpg` if an image URI is missing or fails to load.
