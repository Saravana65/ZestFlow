import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppButton, AppText } from '@/components/common';
import { BottomSheet } from '@/components/feedback';
import { FoodImage } from '@/components/food';
import { getCustomizationProfileForFoodItem } from '@/data';
import { useHaptics } from '@/hooks';
import {
  CustomizationSelection,
  CustomizedCartItem,
  FoodItem,
} from '@/models';
import {
  buildSelectionsFromMap,
  calculateCustomizationPrice,
  getDefaultSelectionsMap,
  validateCustomizationSelections,
} from '@/services';
import { colors, iconSizes, imageAspectRatios, radius, spacing } from '@/theme';
import { formatINR } from '@/utils';

import { CustomizationGroupSection } from './CustomizationGroup';
import { CustomizationSummary } from './CustomizationSummary';

export interface FoodCustomizationSheetProps {
  visible: boolean;
  item: FoodItem | null;
  editingLine?: CustomizedCartItem | null;
  onClose: () => void;
  onConfirmAdd: (
    item: FoodItem,
    selections: CustomizationSelection[],
    quantity: number,
  ) => void;
  onConfirmEdit?: (
    lineId: string,
    selections: CustomizationSelection[],
    quantity: number,
  ) => void;
}

export function FoodCustomizationSheet({
  visible,
  item,
  editingLine,
  onClose,
  onConfirmAdd,
  onConfirmEdit,
}: FoodCustomizationSheetProps) {
  const haptics = useHaptics();
  const profile = useMemo(
    () => (item ? getCustomizationProfileForFoodItem(item) : null),
    [item],
  );

  const [selectedMap, setSelectedMap] = useState<Record<string, string[]>>({});
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!visible || !profile) return;

    if (editingLine) {
      const map: Record<string, string[]> = {};
      for (const grp of profile.groups) {
        const match = editingLine.selections.find((s) => s.groupId === grp.id);
        map[grp.id] = match ? [...match.optionIds] : [];
      }
      setSelectedMap(map);
      setQuantity(editingLine.quantity);
    } else {
      setSelectedMap(getDefaultSelectionsMap(profile));
      setQuantity(1);
    }
  }, [editingLine, profile, visible]);

  const validation = useMemo(() => {
    if (!profile) return { valid: true, errorsByGroup: {} as Record<string, string> };
    return validateCustomizationSelections(profile, selectedMap);
  }, [profile, selectedMap]);

  const selections = useMemo(() => {
    if (!profile) return [];
    return buildSelectionsFromMap(profile, selectedMap);
  }, [profile, selectedMap]);

  const pricing = useMemo(() => {
    if (!item) {
      return { lineTotal: 0, unitPrice: 0, customizationAdjustment: 0 };
    }
    return calculateCustomizationPrice(item.price, selections, quantity);
  }, [item, quantity, selections]);

  if (!item || !profile) return null;

  const handleToggleOption = (groupId: string, optionId: string) => {
    const group = profile.groups.find((g) => g.id === groupId);
    if (!group) return;

    setSelectedMap((prev) => {
      const current = prev[groupId] ?? [];
      if (group.selectionType === 'single') {
        return { ...prev, [groupId]: [optionId] };
      }

      if (current.includes(optionId)) {
        return { ...prev, [groupId]: current.filter((id) => id !== optionId) };
      }
      if (current.length >= group.maxSelections) {
        return prev;
      }
      return { ...prev, [groupId]: [...current, optionId] };
    });
  };

  const handleSubmit = () => {
    if (!validation.valid) return;
    haptics.success();
    if (editingLine && onConfirmEdit) {
      onConfirmEdit(editingLine.id, selections, quantity);
    } else {
      onConfirmAdd(item, selections, quantity);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={editingLine ? 'Edit Customization' : 'Customize Item'}
    >
      <View style={styles.dishHeader}>
        <FoodImage
          uri={item.imageUrl}
          aspectRatio={imageAspectRatios.square}
          borderRadius={radius.md}
          style={styles.thumb}
        />
        <View style={styles.dishInfo}>
          <AppText variant="title" numberOfLines={2}>
            {item.name}
          </AppText>
          <AppText variant="caption" color={colors.text.tertiary}>
            Base: {formatINR(item.price)} • Demo Options
          </AppText>
          <CustomizationSummary selections={selections} compact />
        </View>
      </View>

      <ScrollView style={styles.groupsScroll} showsVerticalScrollIndicator={false}>
        <View style={styles.groupsStack}>
          {profile.groups.map((grp) => (
            <CustomizationGroupSection
              key={grp.id}
              group={grp}
              selectedOptionIds={selectedMap[grp.id] ?? []}
              errorMessage={validation.errorsByGroup[grp.id]}
              onToggleOption={handleToggleOption}
            />
          ))}
        </View>
      </ScrollView>

      <View style={styles.footerRow}>
        <View style={styles.qtyBox}>
          <AnimatedPressable
            onPress={() => {
              haptics.selection();
              setQuantity((q) => Math.max(1, q - 1));
            }}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Decrease quantity"
            style={styles.qtyBtn}
          >
            <Ionicons name="remove" size={iconSizes.sm} color={colors.status.success} />
          </AnimatedPressable>

          <AppText variant="button" color={colors.status.success} style={styles.qtyVal}>
            {quantity}
          </AppText>

          <AnimatedPressable
            onPress={() => {
              haptics.selection();
              setQuantity((q) => Math.min(20, q + 1));
            }}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Increase quantity"
            style={styles.qtyBtn}
          >
            <Ionicons name="add" size={iconSizes.sm} color={colors.status.success} />
          </AnimatedPressable>
        </View>

        <AppButton
          label={`${editingLine ? 'Update' : 'Add item'} — ${formatINR(pricing.lineTotal)}`}
          disabled={!validation.valid}
          onPress={handleSubmit}
          style={styles.addBtn}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  dishHeader: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
  },
  thumb: {
    width: 60,
    height: 60,
  },
  dishInfo: {
    flex: 1,
    gap: spacing.xxs,
  },
  groupsScroll: {
    maxHeight: 340,
  },
  groupsStack: {
    gap: spacing.md,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border.subtle,
  },
  qtyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.status.success,
    paddingHorizontal: spacing.xs,
  },
  qtyBtn: {
    width: 28,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyVal: {
    minWidth: 22,
    textAlign: 'center',
  },
  addBtn: {
    flex: 1,
  },
});
