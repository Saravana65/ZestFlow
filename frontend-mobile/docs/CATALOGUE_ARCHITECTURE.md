# Catalogue Architecture

## Structure (`data/catalogue/`)

- `restaurants.ts`: 105 restaurant records hydrated with static `IMAGE_REGISTRY` assets, branch links, and offer links.
- `restaurantBranches.ts`: 105 branch records across 20 Hyderabad localities and 5 delivery zones.
- `menuCategories.ts`: 342 structured menu sections (`Biryani`, `Recommended`, `Main Course`, `Pizzas`, `Rice and Noodles`, `Desserts`, `Combos & Student Picks`, etc.).
- `foodItems.ts`: 1,078 cuisine-appropriate food items with dietary classification, portion details, freshness windows, and availability status.
- `deliveryZones.ts` & `offers.ts`: Demonstration delivery zones and promotional offers.
- `catalogueMetadata.ts`: Committed dataset counts and generation seed (`20261215`).

## Repository Indexing (`services/demoRepository.ts`)

Module-level `Map` indices provide O(1) lookups by `restaurantId`, `branchId`, `foodItemId`, `menuCategoryId`, `locality`, and `deliveryZoneId` without scanning all 1,078 items on component renders.
