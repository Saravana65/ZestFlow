import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  AnimatedPressable,
  AppText,
  IconButton,
  ScreenContainer,
} from '@/components';
import { colors, iconSizes, radius, shadows, spacing } from '@/theme';

const FAQS = [
  {
    q: 'How do I place an order?',
    a: 'Browse any restaurant menu, add items to your cart, pick a campus drop point, choose a simulated payment method, and tap Place Demo Order.',
  },
  {
    q: 'How does Campus Pool work?',
    a: 'Campus Pool shares a simulated rider across up to 3 compatible orders heading to nearby campus drop points while checking post-preparation food freshness.',
  },
  {
    q: 'How does Timely Ordering work?',
    a: 'Timely Ordering lets you pick a future 15-minute delivery slot or lunch break preset up to 7 days ahead and holds preparation until the planned trigger time.',
  },
  {
    q: 'What is Live-Pulse?',
    a: 'Live-Pulse aggregates eligible reviews from completed local simulation orders over a rolling 48-hour window with a 6-hour half-life.',
  },
  {
    q: 'How do I change my delivery location?',
    a: 'Tap the location header on Home/Food or open Saved Addresses in your Profile tab.',
  },
  {
    q: 'How do simulated payments work?',
    a: 'All payment methods (Demo UPI, Card, Wallet, COD) are local simulations. No real money, UPI IDs, or card credentials are processed.',
  },
  {
    q: 'Is this an actual Swiggy application?',
    a: 'No. ZestFlow-Mobile is an unofficial Swiggy Hackathon prototype demonstrating campus logistics and quality intelligence.',
  },
];

export default function HelpSupportScreen() {
  const [expandedIdx, setExpandedIdx] = useState<number | null>(0);

  return (
    <ScreenContainer edges={['top', 'bottom']} style={styles.root}>
      <View style={styles.topBar}>
        <IconButton
          icon={<Ionicons name="arrow-back" size={iconSizes.md} color={colors.text.primary} />}
          accessibilityLabel="Go back"
          onPress={() => router.back()}
        />
        <AppText variant="title">Help & Support (Prototype)</AppText>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {FAQS.map((faq, idx) => {
          const open = expandedIdx === idx;
          return (
            <AnimatedPressable
              key={faq.q}
              onPress={() => setExpandedIdx(open ? null : idx)}
              style={styles.card}
            >
              <View style={styles.qRow}>
                <AppText variant="bodyMedium" style={styles.flex}>
                  {faq.q}
                </AppText>
                <Ionicons
                  name={open ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={colors.text.secondary}
                />
              </View>
              {open ? (
                <AppText variant="bodySmall" color={colors.text.secondary}>
                  {faq.a}
                </AppText>
              ) : null}
            </AnimatedPressable>
          );
        })}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background.secondary,
  },
  flex: {
    flex: 1,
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
    gap: spacing.sm,
    paddingBottom: spacing.xxxl,
  },
  card: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    gap: spacing.xs,
    ...shadows.sm,
  },
  qRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
