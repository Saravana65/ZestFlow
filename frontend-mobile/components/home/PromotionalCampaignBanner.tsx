import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { BlueScribble, FadeSweep } from '@/components/motion';
import { useAppTheme } from '@/hooks';
import { colors, getConcentricRadius, gradients, layout, radius, spacing } from '@/theme';

import { CampaignCountdown } from './CampaignCountdown';

export interface PromotionalCampaignBannerProps {
  couponCode?: string;
  headline?: string;
  subline?: string;
  expiresAtIso?: string;
  onPress?: () => void;
}

// Fixed UTC future timestamp (does not reset on refresh)
const DEFAULT_CAMPAIGN_EXPIRY_ISO = '2026-12-31T18:29:59Z';

/**
 * High-impact local promotional campaign banner synced with real demo coupon
 * rules (e.g., CAMPUS50 flat ₹50 off on orders ₹199+). Automatically hides timer
 * when expired.
 */
export function PromotionalCampaignBanner({
  couponCode = 'CAMPUS50',
  headline = 'FLAT ₹50 OFF',
  subline = 'On campus orders ₹199+ • Use code CAMPUS50 at checkout',
  expiresAtIso = DEFAULT_CAMPAIGN_EXPIRY_ISO,
  onPress,
}: PromotionalCampaignBannerProps) {
  const { palette } = useAppTheme();
  const [expired, setExpired] = useState(false);

  if (expired) return null;

  const outerR = radius.xl;
  const innerR = getConcentricRadius(outerR, 6);

  return (
    <FadeSweep direction="bottom">
      <View style={styles.wrapper} testID="promotional-campaign-banner">
        <AnimatedPressable
          onPress={onPress}
          hapticFeedback
          accessibilityRole="button"
          accessibilityLabel={`${headline}. ${subline}`}
        >
          <LinearGradient
            colors={gradients.studentSavings}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.card,
              { borderRadius: outerR, borderColor: palette.border.accent },
            ]}
          >
            <View style={[styles.innerFrame, { borderRadius: innerR }]}>
              <View style={styles.topRow}>
                <View style={styles.codePill}>
                  <AppText variant="overline" color={colors.text.inverse}>
                    DEMO OFFER • {couponCode}
                  </AppText>
                </View>
                <CampaignCountdown
                  expiresAtIso={expiresAtIso}
                  onExpire={() => setExpired(true)}
                />
              </View>

              <View style={styles.headlineRow}>
                <AppText variant="h1" color={colors.text.inverse} style={styles.headline}>
                  {headline}
                </AppText>
                <BlueScribble variant="sparkle" color="#DDE9FF" />
              </View>

              <BlueScribble variant="underline" width={110} height={8} color="#DDE9FF" />

              <AppText variant="caption" color="rgba(255,255,255,0.94)" numberOfLines={2}>
                {subline}
              </AppText>
            </View>
          </LinearGradient>
        </AnimatedPressable>
      </View>
    </FadeSweep>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: layout.screenHorizontal,
  },
  card: {
    padding: 6,
    borderWidth: 1,
    overflow: 'hidden',
  },
  innerFrame: {
    padding: spacing.md,
    backgroundColor: 'rgba(16, 17, 20, 0.14)',
    gap: spacing.xs,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  codePill: {
    backgroundColor: 'rgba(16, 17, 20, 0.45)',
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  headlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  headline: {
    letterSpacing: -0.4,
  },
});
