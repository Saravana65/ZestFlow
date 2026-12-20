import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import {
  AccountOptionRow,
  AccountSection,
  AppText,
  ProfileHeader,
} from '@/components';
import { WebShell, webLayout, webShadows } from '@/components/web';
import { useAppTheme } from '@/hooks';
import {
  useFavoritesStore,
  useLocationStore,
  useOrderStore,
  useProfileStore,
  useReviewStore,
} from '@/stores';
import { colors, radius } from '@/theme';

export default function WebProfileScreen() {
  const { width } = useWindowDimensions();
  const { palette, appearanceMode } = useAppTheme();
  const isDesktop = width >= 900;

  const profile = useProfileStore((s) => s.profile);
  const setAppearanceMode = useProfileStore((s) => s.setAppearanceMode);
  const selectedLocation = useLocationStore((s) => s.selectedLocation);
  const savedLocations = useLocationStore((s) => s.savedLocations);
  const orders = useOrderStore((s) => s.orders);
  const favoriteIds = useFavoritesStore((s) => s.favoriteRestaurantIds);
  const reviews = useReviewStore((s) => s.reviews);

  const scheduledCount = orders.filter(
    (o) => o.deliveryTiming === 'SCHEDULED' && o.status !== 'CANCELLED',
  ).length;

  return (
    <WebShell maxWidth={webLayout.maxWidthStandard}>
      <View style={[styles.layout, !isDesktop && styles.layoutStacked]}>
        {/* Left: Profile Card + Quick Stats */}
        <View style={styles.leftCol}>
          <View
            style={[
              styles.card,
              { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
              webShadows.card,
            ]}
          >
            <ProfileHeader
              profile={profile}
              onEditPress={() => router.push('/profile/edit')}
            />
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
              webShadows.card,
            ]}
          >
            <AppText variant="captionBold" color={palette.text.primary} style={styles.bold}>
              Appearance
            </AppText>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['system', 'light', 'dark'] as const).map((mode) => {
                const active = appearanceMode === mode;
                return (
                  <Pressable
                    key={mode}
                    accessibilityRole="button"
                    onPress={() => setAppearanceMode(mode)}
                    style={{
                      flex: 1,
                      paddingVertical: 8,
                      borderRadius: radius.pill,
                      borderWidth: 1,
                      alignItems: 'center',
                      backgroundColor: active ? colors.brand.secondary : palette.surface.muted,
                      borderColor: active ? colors.brand.secondary : palette.border.default,
                    }}
                  >
                    <AppText
                      variant="captionBold"
                      color={active ? colors.text.inverse : palette.text.primary}
                    >
                      {mode.charAt(0).toUpperCase() + mode.slice(1)}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        {/* Right: Swiggy-style Account Grid & Options */}
        <View style={styles.rightCol}>
          <View style={styles.statGrid}>
            <Pressable
              onPress={() => router.push('/orders')}
              style={[
                styles.statCard,
                { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
                webShadows.card,
              ]}
            >
              <Ionicons name="receipt-outline" size={22} color={colors.brand.primary} />
              <AppText variant="h2" color={palette.text.primary} style={styles.bold}>
                {orders.length}
              </AppText>
              <AppText variant="caption" color={palette.text.secondary}>
                Total Orders ({scheduledCount} scheduled)
              </AppText>
            </Pressable>

            <Pressable
              onPress={() => router.push('/favourites')}
              style={[
                styles.statCard,
                { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
                webShadows.card,
              ]}
            >
              <Ionicons name="heart-outline" size={22} color={colors.status.error} />
              <AppText variant="h2" color={palette.text.primary} style={styles.bold}>
                {favoriteIds.length}
              </AppText>
              <AppText variant="caption" color={palette.text.secondary}>
                Saved Favourites
              </AppText>
            </Pressable>

            <Pressable
              onPress={() => router.push('/addresses')}
              style={[
                styles.statCard,
                { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
                webShadows.card,
              ]}
            >
              <Ionicons name="location-outline" size={22} color={colors.status.success} />
              <AppText variant="h2" color={palette.text.primary} style={styles.bold}>
                {savedLocations.length}
              </AppText>
              <AppText variant="caption" color={palette.text.secondary}>
                Saved Gates ({selectedLocation?.label ?? 'None'})
              </AppText>
            </Pressable>
          </View>

          <AccountSection title="Account &amp; Preferences">
            <AccountOptionRow
              icon="location-outline"
              title="Campus Delivery Addresses"
              subtitle={selectedLocation ? selectedLocation.label : 'Select a campus gate'}
              onPress={() => router.push('/addresses')}
            />
            <AccountOptionRow
              icon="star-outline"
              title="My Live-Pulse Reviews"
              subtitle={`${reviews.length} submitted reviews`}
              onPress={() => router.push('/profile/reviews')}
            />
            <AccountOptionRow
              icon="options-outline"
              title="Dietary &amp; Ordering Preferences"
              subtitle="Veg mode, Campus Pool & Timely Ordering defaults"
              onPress={() => router.push('/profile/preferences')}
            />
            <AccountOptionRow
              icon="notifications-outline"
              title="Notifications"
              subtitle="Order updates & pooling alerts"
              onPress={() => router.push('/profile/notifications')}
            />
            <AccountOptionRow
              icon="help-buoy-outline"
              title="Help &amp; Support"
              subtitle="Campus delivery FAQs & order assistance"
              onPress={() => router.push('/help')}
            />
            <AccountOptionRow
              icon="settings-outline"
              title="App Settings &amp; Mode"
              subtitle="Demo vs Connected mode & app info"
              onPress={() => router.push('/settings')}
            />
          </AccountSection>
        </View>
      </View>
    </WebShell>
  );
}

const styles = StyleSheet.create({
  layout: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 28,
  },
  layoutStacked: {
    flexDirection: 'column',
  },
  leftCol: {
    flex: 1,
    minWidth: 280,
    width: '100%',
    gap: 16,
  },
  rightCol: {
    flex: 1.8,
    width: '100%',
    gap: 20,
  },
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  bold: {
    fontWeight: '700',
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  statCard: {
    flex: 1,
    minWidth: 170,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 16,
    gap: 6,
  },
});
