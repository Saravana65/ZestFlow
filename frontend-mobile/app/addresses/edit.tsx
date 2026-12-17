import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import {
  AnimatedPressable,
  AppText,
  IconButton,
  MorphButtonState,
  MorphingProgressButton,
  ScreenContainer,
  SettingsToggle,
} from '@/components';
import { useHaptics } from '@/hooks';
import { CampusLocation } from '@/models';
import { useLocationStore } from '@/stores';
import { colors, iconSizes, radius, spacing, typographyVariants } from '@/theme';

export default function EditAddressScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { success } = useHaptics();

  const locations = useLocationStore((s) => s.locations);
  const savedLocations = useLocationStore((s) => s.savedLocations);
  const addOrUpdateSavedLocation = useLocationStore((s) => s.addOrUpdateSavedLocation);

  const existing = useMemo(
    () => savedLocations.find((l) => l.id === id) ?? locations.find((l) => l.id === id),
    [id, locations, savedLocations],
  );

  const [baseLocationId, setBaseLocationId] = useState(
    existing?.id ?? locations[0]?.id ?? 'loc-1',
  );
  const [label, setLabel] = useState(existing?.label ?? '');
  const [buildingOrGate, setBuildingOrGate] = useState(existing?.buildingOrGate ?? '');
  const [landmark, setLandmark] = useState(existing?.landmark ?? '');
  const [setAsDefault, setSetAsDefault] = useState(Boolean(existing?.isDefault));
  const [saveState, setSaveState] = useState<MorphButtonState>('idle');

  const handleSave = () => {
    if (saveState === 'processing') return;
    const base =
      locations.find((l) => l.id === baseLocationId) ??
      existing ??
      locations[0];
    if (!base) {
      setSaveState('failure');
      return;
    }

    setSaveState('processing');
    const updated: CampusLocation = {
      ...base,
      id: existing ? existing.id : `saved-${base.id}-${Date.now().toString(36)}`,
      label: label.trim() || base.label,
      buildingOrGate: buildingOrGate.trim() || base.buildingOrGate,
      landmark: landmark.trim() || base.landmark,
      isDemoData: true,
    };

    addOrUpdateSavedLocation(updated, setAsDefault);
    setSaveState('success');
    success();
    router.back();
  };

  return (
    <ScreenContainer edges={['top', 'bottom']} style={styles.root}>
      <View style={styles.topBar}>
        <IconButton
          icon={<Ionicons name="arrow-back" size={iconSizes.md} color={colors.text.primary} />}
          accessibilityLabel="Go back"
          onPress={() => router.back()}
        />
        <AppText variant="title">
          {existing ? 'Edit Saved Address' : 'Add Campus Address'}
        </AppText>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          {!existing ? (
            <View style={styles.field}>
              <AppText variant="captionBold" color={colors.text.secondary}>
                BASE CAMPUS LOCATION (DEMO DIRECTORY)
              </AppText>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                {locations.slice(0, 8).map((loc) => (
                  <AnimatedPressable
                    key={loc.id}
                    onPress={() => {
                      setBaseLocationId(loc.id);
                      if (!label) setLabel(loc.label);
                      if (!buildingOrGate) setBuildingOrGate(loc.buildingOrGate);
                      if (!landmark) setLandmark(loc.landmark);
                    }}
                    style={[styles.chip, baseLocationId === loc.id && styles.chipActive]}
                  >
                    <AppText
                      variant="captionBold"
                      color={baseLocationId === loc.id ? colors.text.inverse : colors.text.secondary}
                    >
                      {loc.label}
                    </AppText>
                  </AnimatedPressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          <View style={styles.field}>
            <AppText variant="captionBold" color={colors.text.secondary}>
              ADDRESS LABEL
            </AppText>
            <TextInput
              value={label}
              onChangeText={setLabel}
              placeholder="e.g., Boys Hostel Gate 2"
              placeholderTextColor={colors.text.muted}
              style={styles.input}
              testID="address-label-input"
            />
          </View>

          <View style={styles.field}>
            <AppText variant="captionBold" color={colors.text.secondary}>
              GATE OR BUILDING
            </AppText>
            <TextInput
              value={buildingOrGate}
              onChangeText={setBuildingOrGate}
              placeholder="e.g., Gate 2 / Academic Block A"
              placeholderTextColor={colors.text.muted}
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <AppText variant="captionBold" color={colors.text.secondary}>
              LANDMARK
            </AppText>
            <TextInput
              value={landmark}
              onChangeText={setLandmark}
              placeholder="e.g., Near Central Library"
              placeholderTextColor={colors.text.muted}
              style={styles.input}
            />
          </View>

          <View style={styles.toggleCard}>
            <SettingsToggle
              title="Set as default delivery location"
              value={setAsDefault}
              onValueChange={setSetAsDefault}
              showDivider={false}
            />
          </View>

          <MorphingProgressButton
            label="Save Address"
            processingLabel="Saving Address..."
            successLabel="Address Saved"
            failureLabel="Retry Save"
            state={saveState}
            onPress={handleSave}
            testID="save-address-button"
          />
        </ScrollView>
      </KeyboardAvoidingView>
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
    gap: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  field: {
    gap: spacing.xs,
  },
  input: {
    ...typographyVariants.body,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: colors.surface.card,
    color: colors.text.primary,
  },
  chipRow: {
    gap: spacing.xs,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.surface.card,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  chipActive: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  toggleCard: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
});
