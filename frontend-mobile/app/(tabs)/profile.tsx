import { router } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  AccountOptionRow,
  AccountSection,
  AnimatedSegmentedControl,
  AppText,
  FadeSweep,
  ProfileHeader,
  ScreenContainer,
} from '@/components';
import { useAppTheme } from '@/hooks';
import {
  useFavoritesStore,
  useLocationStore,
  useOrderStore,
  useProfileStore,
  useReviewStore,
  useSearchStore,
} from '@/stores';
import { colors, spacing } from '@/theme';

export default function ProfileTabScreen() {
  const { palette, appearanceMode } = useAppTheme();
  const profile = useProfileStore((s) => s.profile);
  const setAppearanceMode = useProfileStore((s) => s.setAppearanceMode);
  const selectedLocation = useLocationStore((s) => s.selectedLocation);
  const savedLocations = useLocationStore((s) => s.savedLocations);
  const orders = useOrderStore((s) => s.orders);
  const favoriteIds = useFavoritesStore((s) => s.favoriteRestaurantIds);
  const recentRestaurantIds = useSearchStore((s) => s.recentRestaurantIds);
  const recentDishIds = useSearchStore((s) => s.recentDishIds);
  const reviews = useReviewStore((s) => s.reviews);

  const scheduledCount = orders.filter(
    (o) => o.deliveryTiming === 'SCHEDULED' && o.status !== 'CANCELLED',
  ).length;

  return (
    <ScreenContainer
      edges={['top']}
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
        <AppText variant="h2" color={palette.text.primary}>
          Account
        </AppText>
        <AppText variant="caption" color={palette.text.secondary}>
          Unofficial ZestFlow-Mobile Prototype
        </AppText>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <FadeSweep direction="bottom">
          <ProfileHeader
            profile={profile}
            activeCampusLabel={selectedLocation?.label}
            onEditPress={() => router.push('/profile/edit')}
          />
        </FadeSweep>

        <AccountSection title="Appearance">
          <View style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}>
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

        <AccountSection title="Orders & Dining">
          <AccountOptionRow
            icon="receipt-outline"
            title="My Orders"
            subtitle={`${orders.length} local demo ${orders.length === 1 ? 'order' : 'orders'}`}
            onPress={() => router.push('/(tabs)/orders')}
            testID="profile-my-orders"
          />
          <AccountOptionRow
            icon="calendar-outline"
            title="Scheduled Orders"
            subtitle="Timely Ordering deliveries"
            badgeText={scheduledCount > 0 ? `${scheduledCount}` : undefined}
            onPress={() => router.push('/(tabs)/orders')}
            testID="profile-scheduled-orders"
          />
          <AccountOptionRow
            icon="heart-outline"
            title="Favourite Restaurants"
            subtitle={`${favoriteIds.length} saved`}
            onPress={() => router.push('/favourites')}
            testID="profile-favourites"
          />
          <AccountOptionRow
            icon="time-outline"
            title="Recently Viewed"
            subtitle={`${recentRestaurantIds.length + recentDishIds.length} recent items`}
            onPress={() => router.push('/recently-viewed')}
            testID="profile-recently-viewed"
          />
          <AccountOptionRow
            icon="star-outline"
            title="My Reviews"
            subtitle={`${reviews.length} verified simulation ${reviews.length === 1 ? 'review' : 'reviews'}`}
            showDivider={false}
            onPress={() => router.push('/profile/reviews')}
            testID="profile-my-reviews"
          />
        </AccountSection>

        <AccountSection title="Addresses & Preferences">
          <AccountOptionRow
            icon="location-outline"
            title="Saved Addresses"
            subtitle={`${savedLocations.length} campus drop ${savedLocations.length === 1 ? 'point' : 'points'}`}
            onPress={() => router.push('/addresses')}
            testID="profile-saved-addresses"
          />
          <AccountOptionRow
            icon="options-outline"
            title="Student Preferences"
            subtitle="Campus pickup, lunch break & dietary"
            onPress={() => router.push('/profile/preferences')}
            testID="profile-preferences"
          />
          <AccountOptionRow
            icon="notifications-outline"
            title="Notification Preferences"
            subtitle="Local app notification toggles"
            showDivider={false}
            onPress={() => router.push('/profile/notifications')}
            testID="profile-notifications"
          />
        </AccountSection>

        <AccountSection title="Support & Settings">
          <AccountOptionRow
            icon="help-circle-outline"
            title="Help & Support"
            subtitle="Prototype FAQs & order assistance"
            onPress={() => router.push('/help')}
            testID="profile-help"
          />
          <AccountOptionRow
            icon="settings-outline"
            title="Application Settings"
            subtitle="Local data management & reduced motion"
            onPress={() => router.push('/settings')}
            testID="profile-settings"
          />
          <AccountOptionRow
            icon="information-circle-outline"
            title="About ZestFlow-Mobile"
            subtitle="Prototype disclosure & innovations"
            showDivider={false}
            onPress={() => router.push('/settings/about')}
            testID="profile-about"
          />
        </AccountSection>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background.secondary,
  },
  topBar: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
    gap: 2,
  },
  scrollContent: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
});
