# Phase 16A.2 Dark Mode, Layered Surfaces & Depth Architecture

- **Canvas (`#101114`)**: `darkPalette.background.primary` and `darkPalette.background.canvas` avoid pure `#000000` black.
- **Primary Card Surface (`#16181C`)**: `darkPalette.surface.card` used for restaurant cards, profile sections, cart bar, and tab bar.
- **Elevated Surface (`#1D2025`)**: `darkPalette.surface.elevated` used for `ColourStackCard` outer frames and secondary surfaces.
- **Interactive Surface (`#252930`)**: `darkPalette.surface.interactive` used for row icon wells and interactive chips.
- **Mode-Aware Depth (`getCardDepthStyle`)**: Light mode uses soft ambient shadow + `rgba(22,25,30,0.06)` border; Dark mode uses crisp 1px alpha rim borders (`rgba(255,255,255,0.10)` / `0.16`).
- **Persistence**: `LocalProfile.appearanceMode` (`'light' | 'dark' | 'system'`, default `'light'`) persisted in `useProfileStore` and switchable from `/profile`, `/settings`, and `/showcase/motion-lab`.
