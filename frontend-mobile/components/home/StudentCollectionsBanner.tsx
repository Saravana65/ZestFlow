import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { BlueScribble, ColourStackCard } from '@/components/motion';
import { useAppTheme } from '@/hooks';
import { colors, getConcentricRadius, iconSizes, layout, radius, spacing } from '@/theme';

export interface StudentCollectionsBannerProps {
  onSchedulePress?: () => void;
  onCampusPoolPress?: () => void;
}

/**
 * Subtle visual placement for upcoming ZestFlow student innovations.
 * Clearly labelled as demonstration previews; functional algorithms arrive in later phases.
 */
export function StudentCollectionsBanner({
  onSchedulePress,
  onCampusPoolPress,
}: StudentCollectionsBannerProps) {
  const { palette } = useAppTheme();
  const innerBadgeRadius = getConcentricRadius(radius.lg, 6);

  return (
    <View style={styles.wrapper}>
      <View style={styles.row}>
        <AnimatedPressable
          onPress={onCampusPoolPress}
          hapticFeedback
          accessibilityRole="button"
          accessibilityLabel="Campus Pooled Delivery preview"
          style={styles.tileWrap}
        >
          <ColourStackCard tone="campus" outerRadius={radius.lg} inset={4} contentStyle={styles.tileInner}>
            <View style={styles.badgeRow}>
              <View
                style={[
                  styles.iconBadge,
                  {
                    backgroundColor: palette.surface.infoTint,
                    borderRadius: innerBadgeRadius,
                  },
                ]}
              >
                <Ionicons name="people" size={iconSizes.md} color={palette.scribble.primary} />
              </View>
              <BlueScribble variant="sparkle" color={palette.scribble.primary} />
            </View>
            <AppText variant="captionBold" color={palette.text.primary} numberOfLines={1}>
              Campus Pool
            </AppText>
            <AppText variant="overline" color={palette.text.tertiary} numberOfLines={1}>
              DEMO PREVIEW
            </AppText>
          </ColourStackCard>
        </AnimatedPressable>

        <AnimatedPressable
          onPress={onSchedulePress}
          hapticFeedback
          accessibilityRole="button"
          accessibilityLabel="Schedule for lunch preview"
          style={styles.tileWrap}
        >
          <ColourStackCard tone="timely" outerRadius={radius.lg} inset={4} contentStyle={styles.tileInner}>
            <View style={styles.badgeRow}>
              <View
                style={[
                  styles.iconBadge,
                  {
                    backgroundColor: palette.surface.successTint,
                    borderRadius: innerBadgeRadius,
                  },
                ]}
              >
                <Ionicons name="time" size={iconSizes.md} color={colors.status.success} />
              </View>
              <BlueScribble variant="underline" width={36} height={8} color={palette.scribble.highlight} />
            </View>
            <AppText variant="captionBold" color={palette.text.primary} numberOfLines={1}>
              Schedule Lunch
            </AppText>
            <AppText variant="overline" color={palette.text.tertiary} numberOfLines={1}>
              DEMO PREVIEW
            </AppText>
          </ColourStackCard>
        </AnimatedPressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: layout.screenHorizontal,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  tileWrap: {
    flex: 1,
  },
  tileInner: {
    padding: spacing.sm,
    gap: spacing.xxs,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xxs,
  },
  iconBadge: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
