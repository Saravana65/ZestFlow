# Native Splash Screen & Entry Animation

## Seamless Handoff Architecture

1. **Native Splash**: `app.json` configures `expo-splash-screen` with `#FC8019` background and `./assets/images/splash-icon.png` (`imageWidth: 96`).
2. **Prevent Auto-Hide**: `app/_layout.tsx` calls `SplashScreen.preventAutoHideAsync()` at module scope.
3. **Animated Entry Screen (`app/index.tsx` + `components/splash/AnimatedEntryView.tsx`)**:
   - Shares the exact `#FC8019` background and light status bar so `SplashScreen.hideAsync()` produces zero white flash or layout jump.
   - Runs `useEntrySplashAnimation` (`animations/splash.ts`): subtle scale (`0.92 -> 1.0`), opacity (`0 -> 1`), and upward settle (`10dp -> 0`).
   - Respects `useReducedMotion()` by skipping scale/translate transitions when enabled.
   - Waits only for Zustand `AsyncStorage` hydration (`useAppStore.hasHydrated` & `useLocationStore.hasHydrated`)—no artificial delays.
4. **Routing**: Uses `router.replace(destination)` so hardware back navigation from Location Selection or Home never returns to the Splash screen.
