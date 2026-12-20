import { publicDemo } from '@/services/publicDemo';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  AccountOptionRow,
  AccountSection,
  AnimatedSegmentedControl,
  AppButton,
  AppText,
  BottomSheet,
  HoldToConfirmButton,
  IconButton,
  ScreenContainer,
  SettingsToggle,
} from '@/components';
import { useAppTheme, useHaptics } from '@/hooks';
import {
  useCartStore,
  useConnectionStore,
  useFavoritesStore,
  useOrderStore,
  useProfileStore,
  useReviewStore,
  useSearchStore,
} from '@/stores';
import { colors, iconSizes, spacing } from '@/theme';

type ResetTarget =
  | 'searches'
  | 'viewed'
  | 'favourites'
  | 'profile'
  | 'all_demo'
  | null;

export default function SettingsScreen() {
  const { success } = useHaptics();
  const { palette, appearanceMode } = useAppTheme();
  const [confirmTarget, setConfirmTarget] = useState<ResetTarget>(null);

  const profile = useProfileStore((s) => s.profile);
  const updateProfile = useProfileStore((s) => s.updateProfile);
  const setAppearanceMode = useProfileStore((s) => s.setAppearanceMode);
  const resetProfile = useProfileStore((s) => s.resetProfile);

  const clearRecentQueries = useSearchStore((s) => s.clearRecentQueries);
  const clearRecentlyViewed = useSearchStore((s) => s.clearRecentlyViewed);
  const clearFavorites = useFavoritesStore((s) => s.clearFavorites);
  const clearCart = useCartStore((s) => s.clearCart);
  const resetOrders = useOrderStore((s) => s.resetOrders);
  const resetReviews = useReviewStore((s) => s.resetReviews);

  const operatingMode = useConnectionStore((s) => s.operatingMode);
  const connectionStatus = useConnectionStore((s) => s.status);
  const lastHealth = useConnectionStore((s) => s.lastHealth);
  const lastErrorMessage = useConnectionStore((s) => s.lastErrorMessage);
  const setOperatingMode = useConnectionStore((s) => s.setOperatingMode);
  const verifyConnection = useConnectionStore((s) => s.verifyConnection);

  const handleConfirmReset = () => {
    if (confirmTarget === 'searches') clearRecentQueries();
    else if (confirmTarget === 'viewed') clearRecentlyViewed();
    else if (confirmTarget === 'favourites') clearFavorites();
    else if (confirmTarget === 'profile') resetProfile();
    else if (confirmTarget === 'all_demo') {
      clearRecentQueries();
      clearRecentlyViewed();
      clearFavorites();
      clearCart();
      resetProfile();
      resetOrders();
      resetReviews();
    }
    success();
    setConfirmTarget(null);
  };

  return (
    <ScreenContainer
      edges={['top', 'bottom']}
      horizontalPadding={false}
      backgroundColor={palette.background.canvas}
      style={styles.root}
    >
      <View
        style={[
          styles.topBar,
          {
            backgroundColor: palette.surface.card,
            borderBottomColor: palette.border.subtle,
          },
        ]}
      >
        <IconButton
          icon={<Ionicons name="arrow-back" size={iconSizes.md} color={palette.text.primary} />}
          accessibilityLabel="Go back"
          onPress={() => router.back()}
        />
        <AppText variant="title" color={palette.text.primary}>
          Application Settings
        </AppText>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <AccountSection title="Appearance (Light / Dark / System)">
          <View style={styles.appearanceWrap}>
            <AnimatedSegmentedControl
              options={[
                { key: 'light', label: 'Light' },
                { key: 'dark', label: 'Dark' },
                { key: 'system', label: 'System' },
              ]}
              selectedKey={appearanceMode}
              onSelect={(next) => setAppearanceMode(next as 'light' | 'dark' | 'system')}
            />
          </View>
        </AccountSection>

        {!publicDemo && (
        <AccountSection title="Backend Connection Mode">
          <View style={styles.appearanceWrap}>
            <AnimatedSegmentedControl
              options={[
                { key: 'demo', label: 'Demo Mode' },
                { key: 'connected', label: 'Connected Mode' },
              ]}
              selectedKey={operatingMode}
              onSelect={(next) => {
                const mode = next as 'demo' | 'connected';
                setOperatingMode(mode);
                if (mode === 'connected') {
                  void verifyConnection();
                }
              }}
            />
            <View style={{ marginTop: spacing.sm, gap: spacing.xs }}>
              <AppText variant="captionBold" color={palette.text.primary} testID="connection-mode-label">
                {operatingMode === 'demo'
                  ? 'Demo Mode — Standalone simulation.'
                  : 'Connected Mode — Connected to ZestFlow logistics backend.'}
              </AppText>
              <AppText variant="caption" color={palette.text.secondary} testID="connection-status-text">
                {operatingMode === 'demo'
                  ? 'Using local 105-restaurant demonstration catalogue.'
                  : connectionStatus === 'checking'
                    ? 'Checking ZestFlow backend health (may take ~30s on cold start)…'
                    : connectionStatus === 'connected' && lastHealth
                      ? `Connected • Algorithm: ${lastHealth.active_algorithm} • Riders: ${lastHealth.riders}`
                      : lastErrorMessage ?? 'Backend not verified yet. Tap Reconnect below.'}
              </AppText>
              {operatingMode === 'connected' && connectionStatus === 'connected' ? (
                <AppButton
                  label="Browse Campus Restaurants"
                  variant="primary"
                  onPress={() => router.replace('/(tabs)/food')}
                />
              ) : null}
              {operatingMode === 'connected' ? (
                <AppButton
                  label={connectionStatus === 'checking' ? 'Checking…' : 'Reconnect'}
                  variant="secondary"
                  disabled={connectionStatus === 'checking'}
                  onPress={() => void verifyConnection()}
                />
              ) : null}
            </View>
          </View>
        </AccountSection>
        )}

        <AccountSection title="Accessibility & Preferences">
          <SettingsToggle
            title="Reduce app motion preference"
            subtitle="Prefer minimal transitions in custom prototype animations"
            value={profile.reducedMotionOverride}
            onValueChange={(val) => updateProfile({ reducedMotionOverride: val })}
            showDivider={false}
          />
        </AccountSection>

        <AccountSection title="Safe Local Data Controls">
          <AccountOptionRow
            icon="search-outline"
            title="Clear recent searches"
            subtitle="Keeps orders, reviews, and saved addresses intact"
            onPress={() => setConfirmTarget('searches')}
            testID="settings-clear-searches"
          />
          <AccountOptionRow
            icon="time-outline"
            title="Clear viewing history"
            subtitle="Clears recently viewed restaurants and dishes only"
            onPress={() => setConfirmTarget('viewed')}
            testID="settings-clear-viewed"
          />
          <AccountOptionRow
            icon="heart-dislike-outline"
            title="Remove all favourites"
            subtitle="Clears saved favourite restaurants"
            onPress={() => setConfirmTarget('favourites')}
            testID="settings-clear-favourites"
          />
          <AccountOptionRow
            icon="person-outline"
            title="Reset profile preferences"
            subtitle="Restores default local profile settings"
            onPress={() => setConfirmTarget('profile')}
            testID="settings-reset-profile"
          />
          <AccountOptionRow
            icon="refresh-outline"
            title="Reset all demonstration data"
            subtitle="Restores local cart, orders, reviews, and profile on this device"
            showDivider={false}
            onPress={() => setConfirmTarget('all_demo')}
            testID="settings-reset-all"
          />
        </AccountSection>

        <AccountSection title="Information">
          <AccountOptionRow
            icon="information-circle-outline"
            title="About ZestFlow-Mobile"
            subtitle="Prototype disclosure & privacy notes"
            showDivider={false}
            onPress={() => router.push('/settings/about')}
          />
        </AccountSection>
      </ScrollView>

      <BottomSheet
        visible={confirmTarget !== null}
        onClose={() => setConfirmTarget(null)}
        title="Confirm Local Data Action"
      >
        <View style={styles.sheet}>
          <AppText variant="bodySmall" color={colors.text.secondary}>
            {confirmTarget === 'all_demo'
              ? 'This will reset your local prototype cart, simulated orders, local reviews, favourites, search history, and profile preferences on this device. It never affects any external backend.'
              : 'Are you sure you want to clear this local prototype data? Active orders and reviews are preserved unless you choose full demonstration reset.'}
          </AppText>
          {confirmTarget === 'all_demo' ? (
            <HoldToConfirmButton
              label="Hold to Reset All Demo Data"
              onConfirm={handleConfirmReset}
              testID="hold-reset-all-button"
            />
          ) : (
            <AppButton label="Confirm" fullWidth onPress={handleConfirmReset} />
          )}
          <AppButton
            label="Cancel"
            variant="secondary"
            fullWidth
            onPress={() => setConfirmTarget(null)}
          />
        </View>
      </BottomSheet>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background.secondary,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  appearanceWrap: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  sheet: {
    gap: spacing.md,
  },
});
