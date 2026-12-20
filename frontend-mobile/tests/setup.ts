jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: () => true,
  },
  useFocusEffect: jest.fn(),
  useLocalSearchParams: () => ({}),
  usePathname: () => '/home',
}));

jest.mock(
  '@react-native-async-storage/async-storage',
  () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success' },
}));

jest.mock('expo-location', () => ({
  PermissionStatus: {
    GRANTED: 'granted',
    DENIED: 'denied',
    UNDETERMINED: 'undetermined',
  },
  Accuracy: {
    Balanced: 3,
  },
  hasServicesEnabledAsync: jest.fn(() => Promise.resolve(true)),
  getForegroundPermissionsAsync: jest.fn(() =>
    Promise.resolve({ status: 'undetermined', canAskAgain: true }),
  ),
  requestForegroundPermissionsAsync: jest.fn(() =>
    Promise.resolve({ status: 'granted', canAskAgain: true }),
  ),
  getCurrentPositionAsync: jest.fn(() =>
    Promise.resolve({
      coords: { latitude: 12.9716, longitude: 77.5946 },
    }),
  ),
}));

jest.mock('react-native-gesture-handler', () => {
  const React = require('react');
  const { View } = require('react-native');
  const panMock = {
    activeOffsetX: () => panMock,
    activeOffsetY: () => panMock,
    minDistance: () => panMock,
    enabled: () => panMock,
    onBegin: () => panMock,
    onUpdate: () => panMock,
    onEnd: () => panMock,
    onFinalize: () => panMock,
  };
  return {
    GestureHandlerRootView: View,
    GestureDetector: ({ children }: { children: React.ReactNode }) => children,
    Gesture: {
      Pan: () => panMock,
    },
  };
});

jest.mock('react-native-reanimated', () => {
  const React = require('react');
  const { ScrollView, View } = require('react-native');
  return {
    __esModule: true,
    default: {
      createAnimatedComponent: (Component: React.ComponentType<unknown>) => Component,
      ScrollView,
      View,
    },
    ScrollView,
    View,
    useSharedValue: (v: number) => ({ value: v }),
    useAnimatedStyle: (fn: () => object) => fn(),
    useAnimatedScrollHandler: () => jest.fn(),
    useReducedMotion: jest.fn(() => false),
    runOnJS: (fn: (...args: unknown[]) => unknown) => fn,
    withSpring: (v: number) => v,
    withTiming: (v: number) => v,
    withDelay: (_d: number, v: number) => v,
    withRepeat: (v: number) => v,
    withSequence: (...vals: number[]) => vals[vals.length - 1],
    interpolate: (v: number) => v,
    interpolateColor: (_v: number, _inputRange: number[], outputRange: string[]) => outputRange[0],
    Extrapolation: { CLAMP: 'clamp' },
    Easing: {
      bezier: () => (t: number) => t,
      linear: (t: number) => t,
    },
    FadeIn: { duration: () => ({ delay: () => ({ easing: () => ({}) }) }) },
    FadeOut: { duration: () => ({ easing: () => ({}) }) },
    FadeInDown: { duration: () => ({ delay: () => ({ easing: () => ({}) }) }) },
    FadeOutDown: { duration: () => ({ easing: () => ({}) }) },
    FadeInUp: { duration: () => ({ delay: () => ({ easing: () => ({}) }) }) },
    FadeOutUp: { duration: () => ({ easing: () => ({}) }) },
    FadeInRight: { duration: () => ({ delay: () => ({ easing: () => ({}) }) }) },
    FadeInLeft: { duration: () => ({ delay: () => ({ easing: () => ({}) }) }) },
    SlideInDown: { duration: () => ({}) },
    SlideOutDown: { duration: () => ({}) },
  };
});

jest.mock('expo-image', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    Image: (props: Record<string, unknown>) => React.createElement(View, props),
  };
});

jest.mock('expo-linear-gradient', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    LinearGradient: (props: Record<string, unknown>) => React.createElement(View, props),
  };
});

jest.mock('react-native-webview', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    WebView: (props: Record<string, unknown>) => React.createElement(View, props),
  };
});

jest.mock('maplibre-gl', () => ({
  __esModule: true,
  default: {
    Map: jest.fn(() => ({
      on: jest.fn(),
      remove: jest.fn(),
      getCanvas: jest.fn(() => ({ style: {} })),
      getCenter: jest.fn(() => ({ lat: 12.9716, lng: 77.5946 })),
      fitBounds: jest.fn(),
      easeTo: jest.fn(),
    })),
    Marker: jest.fn(() => ({
      setLngLat: jest.fn().mockReturnThis(),
      addTo: jest.fn().mockReturnThis(),
      remove: jest.fn(),
    })),
    LngLatBounds: jest.fn(() => ({
      extend: jest.fn(),
    })),
  },
}), { virtual: true });
