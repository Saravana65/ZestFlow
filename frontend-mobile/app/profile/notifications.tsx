import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  AccountSection,
  AppText,
  IconButton,
  ScreenContainer,
  SettingsToggle,
} from '@/components';
import { useProfileStore } from '@/stores';
import { colors, iconSizes, spacing } from '@/theme';

export default function NotificationPreferencesScreen() {
  const notifications = useProfileStore((s) => s.profile.notifications);
  const updateNotifications = useProfileStore((s) => s.updateNotifications);

  return (
    <ScreenContainer edges={['top', 'bottom']} style={styles.root}>
      <View style={styles.topBar}>
        <IconButton
          icon={<Ionicons name="arrow-back" size={iconSizes.md} color={colors.text.primary} />}
          accessibilityLabel="Go back"
          onPress={() => router.back()}
        />
        <AppText variant="title">Notification Preferences</AppText>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <AccountSection title="Local Prototype Preferences">
          <SettingsToggle
            title="Order status updates"
            subtitle="Local simulated order progression alerts"
            value={notifications.orderUpdates}
            onValueChange={(val) => updateNotifications({ orderUpdates: val })}
          />
          <SettingsToggle
            title="Scheduled order reminders"
            subtitle="Timely Ordering preparation reminders"
            value={notifications.scheduledReminders}
            onValueChange={(val) => updateNotifications({ scheduledReminders: val })}
          />
          <SettingsToggle
            title="Campus Pool preferences"
            subtitle="Compatible campus pool availability"
            value={notifications.campusPoolUpdates}
            onValueChange={(val) => updateNotifications({ campusPoolUpdates: val })}
          />
          <SettingsToggle
            title="Delivery completion"
            subtitle="Notify when simulated delivery completes"
            value={notifications.deliveryCompletion}
            onValueChange={(val) => updateNotifications({ deliveryCompletion: val })}
          />
          <SettingsToggle
            title="Review reminders"
            subtitle="Prompt for Live-Pulse feedback after delivery"
            value={notifications.reviewReminders}
            onValueChange={(val) => updateNotifications({ reviewReminders: val })}
          />
          <SettingsToggle
            title="Demonstration updates"
            subtitle="Optional prototype feature notices"
            value={notifications.demoPromotions}
            onValueChange={(val) => updateNotifications({ demoPromotions: val })}
            showDivider={false}
          />
        </AccountSection>

        <AppText variant="caption" color={colors.text.tertiary}>
          These are local application preferences stored on this device. Background push notifications are not active in this prototype.
        </AppText>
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
  },
});
