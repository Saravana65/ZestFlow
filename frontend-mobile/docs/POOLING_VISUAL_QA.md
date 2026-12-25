# Pooling Visual QA

- **Theme Alignment**: All pooling cards, banners, and sheets use `@/theme` (`colors.surface.card`, `colors.brand.primaryTint`, `colors.status.successBg`, `radius.md`/`radius.lg`).
- **Reduced Motion**: `PoolingSavingsBanner` checks `useReducedMotion()` and disables `FadeIn`/`FadeOut` transitions when enabled.
- **Privacy**: No peer student names, addresses, or order contents are displayed.
- **Limitation**: No physical Android device or emulator was attached in this session; verification is via Jest screen/component tests and Android Metro bundle compilation.
