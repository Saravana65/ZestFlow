import 'react-native-gesture-handler';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import React from 'react';
import { publicDemo } from '@/services/publicDemo';
import { Text, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { modalScreenTransitionOptions, stackScreenTransitionOptions } from '@/animations';
import { SpatialTransitionOverlay } from '@/components/motion';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
    ...Ionicons.font,
    ...MaterialCommunityIcons.font,
  });
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        {publicDemo && (
          <Text accessibilityRole="header" style={{ backgroundColor: '#7e2d0a', color: 'white', textAlign: 'center', fontSize: 13, fontWeight: '700', paddingVertical: 5 }}>
            Demo Mode - simulated orders and payments
          </Text>
        )}
        <Stack screenOptions={stackScreenTransitionOptions}>
          <Stack.Screen name="index" options={{ headerShown: false, animation: 'fade' }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: 'fade' }} />
          <Stack.Screen name="location/index" options={{ headerShown: false }} />
          <Stack.Screen name="location/search" options={{ animation: 'fade_from_bottom' }} />
          <Stack.Screen name="location/campus" />
          <Stack.Screen name="category/[id]" />
          <Stack.Screen name="collection/[id]" />
          <Stack.Screen name="showcase" />
          <Stack.Screen name="showcase/tracking-demo" />
          <Stack.Screen name="showcase/live-pulse-demo" />
          <Stack.Screen name="showcase/motion-lab" />
          <Stack.Screen name="review/[orderId]" />
          <Stack.Screen name="reviews/restaurant/[id]" />
          <Stack.Screen name="reviews/dish/[id]" />
          <Stack.Screen name="search" options={{ animation: 'fade_from_bottom' }} />
          <Stack.Screen name="dish/[id]" />
          <Stack.Screen name="restaurant/[id]" />
          <Stack.Screen name="cart" />
          <Stack.Screen name="checkout" options={modalScreenTransitionOptions} />
          <Stack.Screen name="order-confirmation/[id]" />
          <Stack.Screen name="tracking/[orderId]" />
          <Stack.Screen name="orders/[id]" />
          <Stack.Screen name="profile/edit" />
          <Stack.Screen name="profile/preferences" />
          <Stack.Screen name="profile/reviews" />
          <Stack.Screen name="profile/notifications" />
          <Stack.Screen name="addresses/index" />
          <Stack.Screen name="addresses/edit" />
          <Stack.Screen name="favourites" />
          <Stack.Screen name="recently-viewed" />
          <Stack.Screen name="help/index" />
          <Stack.Screen name="settings/index" />
          <Stack.Screen name="settings/about" />
        </Stack>
        <SpatialTransitionOverlay />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
