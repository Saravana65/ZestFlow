import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common';
import { CustomizationGroup } from '@/models';
import { colors, radius, spacing } from '@/theme';

import { CustomizationOptionRow } from './CustomizationOption';

export interface CustomizationGroupSectionProps {
  group: CustomizationGroup;
  selectedOptionIds: string[];
  errorMessage?: string;
  onToggleOption: (groupId: string, optionId: string) => void;
}

export function CustomizationGroupSection({
  group,
  selectedOptionIds,
  errorMessage,
  onToggleOption,
}: CustomizationGroupSectionProps) {
  const hint =
    group.selectionType === 'single'
      ? 'Select 1'
      : `Select up to ${group.maxSelections}`;

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.titleCol}>
          <AppText variant="title">{group.name}</AppText>
          <AppText variant="caption" color={colors.text.tertiary}>
            {hint}
            {group.description ? ` • ${group.description}` : ''}
          </AppText>
        </View>

        <View
          style={[
            styles.badge,
            group.required ? styles.requiredBadge : styles.optionalBadge,
          ]}
        >
          <AppText
            variant="overline"
            color={group.required ? colors.brand.primary : colors.text.secondary}
          >
            {group.required ? 'REQUIRED' : 'OPTIONAL'}
          </AppText>
        </View>
      </View>

      {errorMessage ? (
        <AppText variant="captionBold" color={colors.status.error}>
          {errorMessage}
        </AppText>
      ) : null}

      <View style={styles.optionsList}>
        {group.options.map((option) => (
          <CustomizationOptionRow
            key={option.id}
            option={option}
            selectionType={group.selectionType}
            selected={selectedOptionIds.includes(option.id)}
            onToggle={(optId) => onToggleOption(group.id, optId)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface.muted,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  titleCol: {
    flex: 1,
    gap: spacing.xxs,
  },
  badge: {
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs,
    borderRadius: radius.xs,
  },
  requiredBadge: {
    backgroundColor: colors.brand.primaryTint,
  },
  optionalBadge: {
    backgroundColor: colors.background.tertiary,
  },
  optionsList: {
    marginTop: spacing.xs,
  },
});
