# Asset Optimization Report (`ZestFlow-Mobile`)

- **Tooling**: Python Pillow (`Image.Resampling.LANCZOS`, progressive JPEG `quality=82, optimize=True`).
- **Targets**:
  - `assets/images/categories/*.jpg` (19 files): `1024x1024` -> max `384x384`
  - `assets/images/restaurants/*.jpg` (4 files) & `assets/images/food/*.jpg` (6 files): max `960px`
  - `assets/images/banners/*.jpg` (3 files): `1344x756` -> max `1280px`
- **Measured Results**:
  - 32 optimized JPGs: `21,334,182` bytes -> `2,198,903` bytes (**89.69% reduction**).
  - Entire `assets/images/` (52 files): `22,684,207` bytes (~21.63 MB) -> `3,548,928` bytes (~3.38 MB, **84.36% reduction**).
- **Category Coverage**: 19 of 29 categories have dedicated photos; 10 remain on intentional culinary vector icons due to `gemini-nano-banana-3` quota limits.
