import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppText, IconButton, LogoCover, ScreenContainer } from '@/components';
import { useAppTheme } from '@/hooks';
import { colors, iconSizes, radius, spacing } from '@/theme';

export default function AboutPrototypeScreen() {
  const { palette, getCardDepthStyle } = useAppTheme();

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
          About ZestFlow-Mobile
        </AppText>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <LogoCover
          title="ZestFlow"
          subtitle="Unofficial Swiggy Hackathon Campus Prototype"
        />

        <View
          style={[
            styles.card,
            getCardDepthStyle('card'),
            {
              backgroundColor: palette.surface.card,
              borderColor: palette.border.subtle,
            },
          ]}
        >
          <AppText variant="h3" color={palette.text.primary}>
            ZestFlow-Mobile v1.0.0
          </AppText>
          <AppText variant="bodySmall" color={palette.text.secondary}>
            Unofficial Swiggy Hackathon prototype demonstrating campus food delivery innovations. Not officially affiliated with Swiggy.
          </AppText>
        </View>

        <View
          style={[
            styles.card,
            getCardDepthStyle('card'),
            {
              backgroundColor: palette.surface.card,
              borderColor: palette.border.subtle,
            },
          ]}
        >
          <AppText variant="subtitle" color={palette.text.primary}>
            Prototype Disclosures
          </AppText>
          <AppText variant="bodySmall" color={palette.text.secondary}>
            • Restaurant catalogue data, prices, and offers are local fictional demonstration records.
          </AppText>
          <AppText variant="bodySmall" color={palette.text.secondary}>
            • Payments are local simulations; no real financial transactions occur.
          </AppText>
          <AppText variant="bodySmall" color={palette.text.secondary}>
            • Rider movement uses an offline schematic campus route rather than live GPS.
          </AppText>
          <AppText variant="bodySmall" color={palette.text.secondary}>
            • Live-Pulse reviews are locally verified simulation order reviews stored on this device.
          </AppText>
          <AppText variant="bodySmall" color={palette.text.secondary}>
            • Backend status: Offline local demonstration mode (backend integration planned for Phase 17).
          </AppText>
        </View>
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
    gap: spacing.md,
  },
  card: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    gap: spacing.xs,
  },
});
