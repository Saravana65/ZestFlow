# Motion Performance

- Animations execute via Reanimated shared values and spring/timing primitives rather than JS `setInterval` loops or per-frame AsyncStorage writes.
- `AnimatedIconTransition` uses opacity/scale/rotation rather than expensive continuous native blur passes.
- **Limitation**: Target 60 FPS is a design goal; actual on-device Android frame-time profiling has not been performed in this session (no physical device attached).
