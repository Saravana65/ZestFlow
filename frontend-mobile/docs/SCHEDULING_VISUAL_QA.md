# Scheduling Visual QA

- **Theme Compliance**: All scheduling cards, date pills, slot grids, and sheets use `@/theme` tokens.
- **Accessibility**: Unavailable slots show both a lock icon and `"Unavailable"` label (not colour alone); `BottomSheet` respects `useReducedMotion()`.
- **Limitation**: No physical Android device or emulator was attached in this session; verification is based on Jest component/screen tests and Android Metro bundle export.
