# Signature Entry Animation (`ZestFlowEntryAnimation`)

- **Components**: `components/splash/ZestFlowEntryAnimation.tsx`, `AnimatedZSymbol.tsx`, `ZestFlowWordmark.tsx`, `BrandRevealOverlay.tsx`, wired in `app/index.tsx`.
- **Sequence**: `0–100ms` orange gradient canvas -> `100–300ms` white `Z` clip reveal -> `300–450ms` continuous `Z` glides left -> `450–650ms` `estFlow` reveals -> `650–800ms` concentric ring & Blue Scribble sweep -> `880ms` routes to `resolveLaunchDestination()` (`/home` for returning users, `/location` for first launch).
- **Reduced Motion**: Immediate wordmark fade (`180ms`) and `240ms` navigation handoff.
