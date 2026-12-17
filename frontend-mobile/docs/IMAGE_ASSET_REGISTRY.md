# Image Asset Registry (`ZestFlow-Mobile`)

- **Registry File**: `data/imageRegistry.ts` (`IMAGE_REGISTRY`, `IMAGE_REGISTRY_LIST`, `resolveRepresentativeAsset()`).
- **Total Files in `assets/images/`**: `52` files (`22,684,207` bytes / ~21.63 MB).
- **Unique Food Photographs**: `26` unique JPGs (`3` banners, `19` category photos, `4` distinct restaurant/dish hero photos).
- **Caching & Resilience**: `components/food/FoodImage.tsx` uses `expo-image` with `cachePolicy="memory-disk"`, `transition={200}`, fixed `aspectRatio`, and `LOCAL_FALLBACK_IMAGE` on error.
