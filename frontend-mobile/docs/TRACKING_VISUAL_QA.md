# Tracking Visual QA

- **Accessibility**: Textual `LiveETACard`, `DeliveryUpdateBanner`, and `OrderProgressTimeline` convey full status independently of the schematic map.
- **Reduced Motion**: `AnimatedRiderMarker` and `DeliveryCompletionCard` check `useReducedMotion()` and skip spring/timing animations when enabled.
- **Limitation**: No physical Android device or emulator was attached in this session; visual QA is based on Jest component/screen tests and Android Metro bundle compilation.
