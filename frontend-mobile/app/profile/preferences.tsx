import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  AccountOptionRow,
  AccountSection,
  AppText,
  IconButton,
  ScreenContainer,
  SettingsToggle,
} from '@/components';
import { DEFAULT_LUNCH_BREAK_PRESETS } from '@/data/schedulingScenarios';
import { useLocationStore, useProfileStore } from '@/stores';
import { colors, iconSizes, spacing } from '@/theme';

export default function StudentPreferencesScreen() {
  const profile = useProfileStore((s) => s.profile);
  const updateProfile = useProfileStore((s) => s.updateProfile);
  const selectedLocation = useLocationStore((s) => s.selectedLocation);

  const activePreset = DEFAULT_LUNCH_BREAK_PRESETS.find(
    (p) => p.id === profile.preferredLunchBreakId,
  );

  return (
    <ScreenContainer edges={['top', 'bottom']} style={styles.root}>
      <View style={styles.topBar}>
        <IconButton
          icon={<Ionicons name="arrow-back" size={iconSizes.md} color={colors.text.primary} />}
          accessibilityLabel="Go back"
          onPress={() => router.back()}
        />
        <AppText variant="title">Student Preferences</AppText>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <AccountSection title="Campus & Scheduling">
          <AccountOptionRow
            icon="location-outline"
            title="Preferred Campus Drop"
            subtitle={selectedLocation?.label ?? 'Not set'}
            onPress={() => router.push('/addresses')}
          />
          <AccountOptionRow
            icon="time-outline"
            title="Preferred Lunch Break"
            subtitle={activePreset ? `${activePreset.label} (${activePreset.subtitle})` : 'Lunch Break'}
            showDivider={false}
            onPress={() => router.push('/profile/edit')}
          />
        </AccountSection>

        <AccountSection title="Delivery Mode Preference">
          <SettingsToggle
            title="Prefer Campus Pool when eligible"
            subtitle="Prefills Campus Pool at checkout when available (never guaranteed)"
            value={profile.preferCampusPool}
            onValueChange={(val) => updateProfile({ preferCampusPool: val })}
            showDivider={false}
            testID="prefer-campus-pool-toggle"
          />
        </AccountSection>

        <AppText variant="caption" color={colors.text.tertiary}>
          Preferences prefill checkout options only. Orders are never submitted automatically and dietary preferences are not medical or allergy guarantees.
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
