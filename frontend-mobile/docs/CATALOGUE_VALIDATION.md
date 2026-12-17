# Catalogue Validation (`services/catalogueValidation.ts`)

`validateCatalogueIntegrity()` enforces:
- Minimum scale (`>= 100` restaurants, `>= 1,000` food items).
- Unique IDs across restaurants, branches, menu categories, and food items.
- Zero orphan branches, menu categories, or food items.
- Positive prices and `originalPrice >= price` on discounted items.
- Non-empty cuisines, valid image references, and strict price-cap compliance for all student meal collections (`Meals Under ₹99`, `Meals Under ₹149`, etc.).
