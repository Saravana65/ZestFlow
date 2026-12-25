import {
  CustomizationGroup,
  CustomizationProfile,
  CustomizationSelection,
} from '@/models';

export function toPaise(rupees: number): number {
  if (!Number.isFinite(rupees) || rupees <= 0) return 0;
  return Math.round(rupees * 100);
}

export function fromPaise(paise: number): number {
  return Math.round(paise) / 100;
}

/**
 * Produces a deterministic canonical string key for a set of customization selections
 * regardless of the order in which groups or options were clicked.
 */
export function buildCanonicalCustomizationKey(
  selections: CustomizationSelection[],
): string {
  if (selections.length === 0) return 'plain';
  return [...selections]
    .filter((s) => s.optionIds.length > 0)
    .sort((a, b) => a.groupId.localeCompare(b.groupId))
    .map((s) => `${s.groupId}:${[...s.optionIds].sort().join(',')}`)
    .join('|') || 'plain';
}

export function calculateCustomizationPrice(
  basePriceRupees: number,
  selections: CustomizationSelection[],
  quantity: number,
) {
  const safeQty = Math.max(1, Math.floor(quantity));
  const baseUnitPricePaise = toPaise(basePriceRupees);
  const adjustmentPaise = selections.reduce(
    (sum, sel) => sum + toPaise(sel.adjustmentTotal),
    0,
  );
  const unitPricePaise = baseUnitPricePaise + adjustmentPaise;
  const lineTotalPaise = unitPricePaise * safeQty;

  return {
    baseUnitPrice: fromPaise(baseUnitPricePaise),
    customizationAdjustment: fromPaise(adjustmentPaise),
    unitPrice: fromPaise(unitPricePaise),
    lineTotal: fromPaise(lineTotalPaise),
    unitPricePaise,
    lineTotalPaise,
  };
}

export function buildSelectionsFromMap(
  profile: CustomizationProfile,
  selectedByGroup: Record<string, string[]>,
): CustomizationSelection[] {
  const result: CustomizationSelection[] = [];

  for (const group of profile.groups) {
    const pickedIds = selectedByGroup[group.id] ?? [];
    if (pickedIds.length === 0) continue;

    const optionMap = new Map(group.options.map((o) => [o.id, o]));
    const validOptions = pickedIds
      .map((id) => optionMap.get(id))
      .filter((opt): opt is NonNullable<typeof opt> => Boolean(opt && opt.isAvailable));

    if (validOptions.length === 0) continue;

    const adjustmentPaise = validOptions.reduce(
      (sum, o) => sum + toPaise(o.additionalPrice),
      0,
    );

    result.push({
      groupId: group.id,
      groupName: group.name,
      optionIds: validOptions.map((o) => o.id),
      optionNames: validOptions.map((o) => o.name),
      adjustmentTotal: fromPaise(adjustmentPaise),
    });
  }

  return result;
}

export function getDefaultSelectionsMap(
  profile: CustomizationProfile,
): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  for (const group of profile.groups) {
    const defaults = group.options
      .filter((o) => o.isDefault && o.isAvailable)
      .map((o) => o.id);
    if (defaults.length > 0) {
      map[group.id] = defaults.slice(0, group.maxSelections);
    } else {
      map[group.id] = [];
    }
  }
  return map;
}

export function validateGroupSelection(
  group: CustomizationGroup,
  pickedIds: string[],
): string | null {
  const optionMap = new Map(group.options.map((o) => [o.id, o]));
  const availablePicked = pickedIds.filter((id) => optionMap.get(id)?.isAvailable);

  if (availablePicked.length !== pickedIds.length) {
    return 'Contains an unavailable option';
  }
  if (group.required && availablePicked.length < Math.max(1, group.minSelections)) {
    return `Select at least ${Math.max(1, group.minSelections)} option`;
  }
  if (availablePicked.length < group.minSelections) {
    return `Select at least ${group.minSelections} options`;
  }
  if (availablePicked.length > group.maxSelections) {
    return `Select at most ${group.maxSelections} options`;
  }
  return null;
}

export function validateCustomizationSelections(
  profile: CustomizationProfile,
  selectedByGroup: Record<string, string[]>,
): { valid: boolean; errorsByGroup: Record<string, string> } {
  const errorsByGroup: Record<string, string> = {};

  for (const group of profile.groups) {
    const err = validateGroupSelection(group, selectedByGroup[group.id] ?? []);
    if (err) {
      errorsByGroup[group.id] = err;
    }
  }

  return {
    valid: Object.keys(errorsByGroup).length === 0,
    errorsByGroup,
  };
}
