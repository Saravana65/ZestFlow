# Forgiving Search (`ZestFlow-Mobile`)

- **Engine**: `services/searchEngine.ts`, `services/searchIndex.ts`, `services/searchRanking.ts`, and `data/searchSynonyms.ts`.
- **Supported Variants**: `biryani` / `biriyani` / `briyani` / `birani`, `dosa` / `dosai`, `pizza` / `piza`, `burger` / `burgar` / `burgr`, `shawarma` / `shwarma`, `momo` / `momos` / `mommos`, plus case-insensitive, whitespace-normalized, partial, and budget queries (`veg biryani under 200`).
- **Constraints**: Explicit dietary filters (Veg Only) are never silently overridden.
