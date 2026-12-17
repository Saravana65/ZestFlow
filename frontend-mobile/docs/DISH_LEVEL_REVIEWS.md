# Dish-Level Reviews

- `app/review/[orderId].tsx` deduplicates multiple customized variants of the same `foodItemId` in an order so review counts are never inflated by item quantity or customizations.
- `app/reviews/dish/[id].tsx` queries `FOOD_ITEM` reviews strictly by exact `foodItemId` without merging dishes that share similar names.
