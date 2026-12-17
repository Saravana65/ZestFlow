import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import { BottomSheet } from '@/components/feedback/BottomSheet';
import { Order, TrackingSnapshot } from '@/models';
import { colors, radius, spacing } from '@/theme';

export interface DeliveryHelpSheetProps {
  visible: boolean;
  order: Order;
  snapshot: TrackingSnapshot;
  onClose: () => void;
}

export function DeliveryHelpSheet({
  visible,
  order,
  snapshot,
  onClose,
}: DeliveryHelpSheetProps) {
  const [selectedTopic, setSelectedTopic] = useState<string>('where');

  const faqs = [
    {
      id: 'where',
      q: 'Where is my order?',
      a: `${snapshot.bannerMessage} Current simulated ETA: ${snapshot.etaMinutes} mins.`,
    },
    {
      id: 'eta',
      q: 'Why has my delivery estimate changed?',
      a: `Local tracking adjusts ETA dynamically for simulated kitchen prep or traffic (${snapshot.scenarioId.replace(/_/g, ' ')}).`,
    },
    {
      id: 'pickup',
      q: 'Where should I collect my order?',
      a: `Meet at ${order.deliveryLocation.label} (${order.deliveryLocation.buildingOrGate}).`,
    },
    {
      id: 'pool',
      q: 'What is Campus Pool?',
      a: 'Campus Pool shares a simulated rider across up to 3 compatible campus orders while checking food freshness.',
    },
    {
      id: 'schedule',
      q: 'How does scheduled delivery work?',
      a: 'Timely Ordering holds preparation until the planned trigger time before your requested campus delivery slot.',
    },
  ];

  const activeFaq = faqs.find((f) => f.id === selectedTopic) ?? faqs[0];

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Delivery Assistance (Demo)"
    >
      <View style={styles.container} testID="delivery-help-sheet">
        <View style={styles.topics}>
          {faqs.map((faq) => {
            const active = faq.id === selectedTopic;
            return (
              <AnimatedPressable
                key={faq.id}
                onPress={() => setSelectedTopic(faq.id)}
                style={[styles.topicBtn, active && styles.topicBtnActive]}
              >
                <AppText
                  variant="bodySmall"
                  color={active ? colors.brand.primaryDark : colors.text.primary}
                >
                  {faq.q}
                </AppText>
              </AnimatedPressable>
            );
          })}
        </View>

        <View style={styles.answerBox}>
          <AppText variant="captionBold">{activeFaq.q}</AppText>
          <AppText variant="bodySmall" color={colors.text.secondary}>
            {activeFaq.a}
          </AppText>
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  topics: {
    gap: spacing.xs,
  },
  topicBtn: {
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.background.primary,
  },
  topicBtnActive: {
    borderColor: colors.brand.primary,
    backgroundColor: colors.brand.primaryTint,
  },
  answerBox: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface.muted,
    gap: 4,
  },
});
