import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import { BottomSheet } from '@/components/feedback/BottomSheet';
import { useHaptics } from '@/hooks';
import { DemoPaymentMethod, PaymentSimulationScenario } from '@/models';
import { DEMO_PAYMENT_METHODS } from '@/services';
import { colors, radius, spacing } from '@/theme';

export interface PaymentSelectionSheetProps {
  visible: boolean;
  selectedMethod: DemoPaymentMethod | null;
  scenario: PaymentSimulationScenario;
  onSelectMethod: (method: DemoPaymentMethod) => void;
  onSelectScenario: (scenario: PaymentSimulationScenario) => void;
  onClose: () => void;
}

const SCENARIO_OPTIONS: { value: PaymentSimulationScenario; label: string }[] = [
  { value: 'success', label: 'Success' },
  { value: 'failed', label: 'Fail' },
  { value: 'cancelled', label: 'Cancel' },
];

export function PaymentSelectionSheet({
  visible,
  selectedMethod,
  scenario,
  onSelectMethod,
  onSelectScenario,
  onClose,
}: PaymentSelectionSheetProps) {
  const { selection } = useHaptics();

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Select Simulated Payment"
    >
      <View style={styles.container}>
        <AppText variant="caption" color={colors.text.secondary}>
          Prototype only — no real UPI IDs, cards, or financial transactions are processed.
        </AppText>

        <View style={styles.list}>
          {DEMO_PAYMENT_METHODS.map((method) => {
            const isSelected = selectedMethod?.id === method.id;
            return (
              <AnimatedPressable
                key={method.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected }}
                onPress={() => {
                  selection();
                  onSelectMethod(method);
                  onClose();
                }}
                style={[styles.row, isSelected && styles.rowSelected]}
                testID={`payment-option-${method.id}`}
              >
                <Ionicons
                  name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                  size={20}
                  color={isSelected ? colors.brand.primary : colors.text.tertiary}
                />
                <View style={styles.iconBox}>
                  <Ionicons
                    name={method.iconName as keyof typeof Ionicons.glyphMap}
                    size={18}
                    color={colors.brand.primary}
                  />
                </View>
                <View style={styles.rowText}>
                  <AppText variant="bodyMedium">{method.title}</AppText>
                  <AppText variant="caption" color={colors.text.secondary}>
                    {method.subtitle}
                  </AppText>
                </View>
              </AnimatedPressable>
            );
          })}
        </View>

        <View style={styles.scenarioSection}>
          <AppText variant="captionBold" color={colors.text.secondary}>
            SIMULATION OUTCOME (QA)
          </AppText>
          <View style={styles.scenarioRow}>
            {SCENARIO_OPTIONS.map((opt) => {
              const active = scenario === opt.value;
              return (
                <AnimatedPressable
                  key={opt.value}
                  accessibilityRole="button"
                  onPress={() => {
                    selection();
                    onSelectScenario(opt.value);
                  }}
                  style={[styles.scenarioChip, active && styles.scenarioChipActive]}
                  testID={`payment-scenario-${opt.value}`}
                >
                  <AppText
                    variant="captionBold"
                    color={active ? colors.text.inverse : colors.text.secondary}
                  >
                    {opt.label}
                  </AppText>
                </AnimatedPressable>
              );
            })}
          </View>
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  list: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.background.primary,
  },
  rowSelected: {
    borderColor: colors.brand.primary,
    backgroundColor: colors.brand.primaryTint,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.brand.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  scenarioSection: {
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border.subtle,
    gap: spacing.sm,
  },
  scenarioRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  scenarioChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface.muted,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  scenarioChipActive: {
    backgroundColor: colors.brand.secondary,
    borderColor: colors.brand.secondary,
  },
});
