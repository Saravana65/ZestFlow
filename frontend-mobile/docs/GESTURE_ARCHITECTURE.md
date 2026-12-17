# Gesture Architecture

- Built on `react-native-gesture-handler` (`Gesture.Pan`) and `react-native-reanimated` worklets.
- `VelocityTiltCard` and `ElasticScrollContainer` use `activeOffsetX`/`activeOffsetY` thresholds so vertical scrolling is never locked by horizontal gesture detectors.
- `HoldToConfirmButton` cancels cleanly on early `onPressOut` and provides an accessible tap-twice alternative (`testID-accessible-alt`).
- `OriginAwareMenu` clamps coordinates against `useSafeAreaInsets()` and `useWindowDimensions()`, supporting outside-tap and Android hardware back dismissal (`onRequestClose`).
