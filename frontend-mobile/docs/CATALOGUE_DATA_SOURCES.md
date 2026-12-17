# Catalogue Data Sources & Provenance

## Disclosure

All restaurants, branches, menus, prices, ratings, reviews, and delivery estimates in `ZestFlow-Mobile` are **fictional demonstration data** generated for prototype UI/UX development. They do not represent live commercial inventory or verified restaurant pricing.

## Provenance Breakdown

- **Restaurant & Brand Identities**: 105 fictional Hyderabad-themed demonstration restaurants (`dataProvenance: 'fictional_demo'`).
- **Localities**: 20 Hyderabad neighbourhoods grouped into 5 demonstration delivery zones for geographic context.
- **Menus & Prices**: 1,078 synthetic dishes (`772` veg, `279` non-veg, `27` egg) generated within realistic category price bands.
- **Imagery**: 13 locally bundled AI-generated prototype food photographs (`IMAGE_REGISTRY` in `data/imageRegistry.ts`, `isIllustrative: true`) plus vector culinary icons for categories without individual photos.
- **Ratings & ETAs**: Deterministic simulated values (`3.7–4.8` rating, `14–42` min ETA).
