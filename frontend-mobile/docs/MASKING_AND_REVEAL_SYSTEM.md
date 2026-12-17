# Masking and Reveal System

- **Masked Edges (`components/motion/MaskedEdgeContainer.tsx`)**: Non-blocking `LinearGradient` left/right edge fades (`18–28 dp`) matching the active theme surface (`palette.background.primary` or explicit `fadeColor`). Integrated on `PromotionCarousel`, `FoodCategorySection`, `Curated Collections`, `Recommended & Bestsellers`, and `Motion Lab`.
- **Clip Reveal (`components/motion/MaskedReveal.tsx`)**: Directional overflow-clipped reveals (`direction`: `'bottom' | 'top' | 'left' | 'right' | 'center'`). Integrated in `SavingsCelebration` and `Motion Lab`, with instant static visibility under reduced motion.
- **Fade and Sweep (`components/motion/FadeSweep.tsx`)**: Opacity + controlled directional sweep (`280 ms` default, instant under reduced motion). Integrated across `/home`, `/food`, `/profile`, `/restaurant/[id]`, `SavingsCelebration`, and `Motion Lab`.
