import { router } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { DeliveryLoader } from '@/components/common/DeliveryLoader';
import { ZestFlowEntryAnimation } from '@/components/splash';
import { resolveLaunchDestination, useAppStore, useLocationStore } from '@/stores';
import { colors } from '@/theme';

/**
 * Seamless Splash -> Signature ZestFlow Entry -> First-Launch / Returning-User Router.
 * Uses router.replace() so back navigation never returns to Splash.
 */
export default function EntrySplashScreen() {
  const hasCompletedFirstLaunch = useAppStore((s) => s.hasCompletedFirstLaunch);
  const appHydrated = useAppStore((s) => s.hasHydrated);
  const selectedLocation = useLocationStore((s) => s.selectedLocation);
  const locationHydrated = useLocationStore((s) => s.hasHydrated);
  const navigatedRef = useRef(false);

  const isReady = appHydrated && locationHydrated;

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  const handleTransition = useCallback(() => {
    if (navigatedRef.current) return;
    navigatedRef.current = true;
    const destination = resolveLaunchDestination(hasCompletedFirstLaunch, selectedLocation);
    router.replace(destination);
  }, [hasCompletedFirstLaunch, selectedLocation]);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      {!isReady ? (
        <DeliveryLoader message="Finding something delicious" />
      ) : (
        <ZestFlowEntryAnimation
          readyToNavigate={isReady}
          onAnimationComplete={handleTransition}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.brand.primary,
  },
});
