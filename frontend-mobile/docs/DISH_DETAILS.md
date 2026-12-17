# Dish Details (`app/dish/[id].tsx` & `components/food/DishDetails.tsx`)

- Displays hero `FoodImage`, dietary classification (`Vegetarian`, `Contains Egg`, `Non-Vegetarian`), bestseller badge, price/originalPrice, serving size, description, restaurant link, and `AnimatedAddButton`.
- Uses only actual catalogue fields (never fabricates nutritional or ingredient data).
- Customizable dishes display a clear Phase 8 customization notice rather than silently skipping required choices.
- Invalid dish IDs render a clean fallback screen with `"Back to Home"`.
