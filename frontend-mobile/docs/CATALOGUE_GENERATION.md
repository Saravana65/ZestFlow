# Catalogue Generation (`scripts/generateCatalogue.ts`)

## Reproducibility

The catalogue is generated offline via a deterministic Mulberry32 PRNG (`seed = 20261215`) and committed as static TypeScript modules under `data/catalogue/`. The mobile app never regenerates IDs or prices at runtime.

## Command

```bash
npx tsx scripts/generateCatalogue.ts
```

Legacy Phase 1–4 IDs (`rest-saffron-kitchen`, `rest-hearth-crust`, `rest-dakshin-tiffin`, `rest-wok-momo`, `rest-campus-burger`) are preserved so saved favourites and cart items remain compatible.
