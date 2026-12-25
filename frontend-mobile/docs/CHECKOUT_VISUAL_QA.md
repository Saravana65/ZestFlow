# Checkout Visual QA

## Verified Design & Interaction Checklist

- **Theme Compliance**: All checkout and order components consume `colors`, `spacing`, `radius`, `shadows`, and `typographyVariants` from `@/theme`.
- **Responsive Layout**: Scrollable `KeyboardAvoidingView` + `ScrollView` with `SafeAreaInsets` on `CheckoutHeader` and `PlaceOrderBar` prevents overlap with Android navigation bars.
- **Reduced Motion**: `OrderConfirmationCard` checks `useReducedMotion()` and skips spring/timing entrance animation when reduced motion is enabled.
- **Haptics**: `useHaptics()` provides tactile feedback on back navigation, location change, payment selection, and Place Demo Order tap.
- **Limitation**: No Android emulator or physical device was attached in this session; visual verification is based on component/screen Jest tests and Android Metro bundle compilation.
