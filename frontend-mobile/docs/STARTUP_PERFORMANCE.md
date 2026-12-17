# Startup Performance (`ZestFlow-Mobile`)

- **Sequence**: Native Splash (`expo-splash-screen` `#FC8019`) -> Async Inter font load (`useFonts` in `app/_layout.tsx`, non-blocking fallback) -> Zustand AsyncStorage hydration -> First-launch / saved-location route decision -> Homepage.
- **Optimization**: No artificial splash delays; `useFonts` does not block initial tree mounting; image asset footprint reduced by 84.36% (`22.68 MB` -> `3.55 MB`).
- **Limitation**: Physical Android cold-start timing was not measured (no attached device).
