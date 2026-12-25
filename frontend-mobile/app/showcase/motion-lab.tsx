import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { ComponentRef, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  AnimatedFavouriteButton,
  AnimatedIconTransition,
  AnimatedNumber,
  AnimatedPressable,
  AnimatedSegmentedControl,
  AppButton,
  AppText,
  BadgePill,
  BlueScribble,
  ColourStackCard,
  DeliveryLoader,
  ElasticScrollContainer,
  FadeSweep,
  HoldToConfirmButton,
  IconButton,
  LogoCover,
  MagneticButton,
  MaskedEdgeContainer,
  MaskedReveal,
  MorphButtonState,
  MorphingProgressButton,
  OriginAwareMenu,
  ScreenContainer,
  SkeletonHandoff,
  SquashToggle,
  StagedFocusContainer,
  StaggeredRow,
  UndoSnackbar,
  VelocityTiltCard,
} from '@/components';
import { useAppTheme } from '@/hooks';
import { useProfileStore } from '@/stores';
import { colors, iconSizes, radius, spacing } from '@/theme';

export default function MotionLabScreen() {
  const { palette, appearanceMode } = useAppTheme();
  const setAppearanceMode = useProfileStore((s) => s.setAppearanceMode);
  const [reducedMode, setReducedMode] = useState(false);
  const [squashOn, setSquashOn] = useState(true);
  const [holdConfirmedCount, setHoldConfirmedCount] = useState(0);
  const [segmentKey, setSegmentKey] = useState<'all' | 'pool' | 'scheduled'>('all');
  const [skeletonLoading, setSkeletonLoading] = useState(true);
  const [morphState, setMorphState] = useState<MorphButtonState>('idle');
  const [menuVisible, setMenuVisible] = useState(false);
  const [menuChoice, setMenuChoice] = useState('relevance');
  const [menuAnchor, setMenuAnchor] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const menuTriggerRef = useRef<ComponentRef<typeof View>>(null);
  const [heartLiked, setHeartLiked] = useState(false);
  const [iconActive, setIconActive] = useState(false);
  const [maskVisible, setMaskVisible] = useState(true);
  const [stagedFocus, setStagedFocus] = useState(false);
  const [expandedElement, setExpandedElement] = useState(false);
  const [labAmount, setLabAmount] = useState(249);
  const [undoVisible, setUndoVisible] = useState(false);

  const resetAll = () => {
    setSquashOn(true);
    setHoldConfirmedCount(0);
    setSegmentKey('all');
    setSkeletonLoading(true);
    setMorphState('idle');
    setHeartLiked(false);
    setIconActive(false);
    setMaskVisible(true);
    setStagedFocus(false);
    setExpandedElement(false);
  };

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
        <View style={styles.flex}>
          <AppText variant="title" color={palette.text.primary}>
            Motion Lab (Internal)
          </AppText>
          <AppText variant="caption" color={palette.text.secondary}>
            16 Microinteractions • Visual Depth QA
          </AppText>
        </View>
        <AnimatedPressable onPress={resetAll} testID="motion-lab-reset">
          <AppText variant="captionBold" color={palette.brand.primary}>
            Reset
          </AppText>
        </AnimatedPressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <SquashToggle
            value={reducedMode}
            onValueChange={setReducedMode}
            accessibilityLabel="Toggle reduced motion preview"
            label={reducedMode ? 'Mode: Reduced Motion' : 'Mode: Normal Motion'}
            testID="motion-lab-reduced-toggle"
          />
        </View>

        <View style={styles.card}>
          <AppText variant="subtitle">1. Toggle Squash • 2. Hold to Confirm • 3. Magnetic Button</AppText>
          <SquashToggle
            value={squashOn}
            onValueChange={setSquashOn}
            accessibilityLabel="Demo squash toggle"
            label={`Veg Filter / Settings Toggle (${squashOn ? 'ON' : 'OFF'})`}
            forceReducedMotion={reducedMode}
            testID="motion-lab-squash"
          />
          <HoldToConfirmButton
            label={`Hold to Confirm (${holdConfirmedCount})`}
            onConfirm={() => setHoldConfirmedCount((c) => c + 1)}
            forceReducedMotion={reducedMode}
            testID="motion-lab-hold"
          />
          <MagneticButton
            onPress={() => {}}
            style={styles.magneticPill}
            forceReducedMotion={reducedMode}
            testID="motion-lab-magnetic"
          >
            <AppText variant="button" color={colors.text.inverse}>
              Magnetic Primary Action
            </AppText>
          </MagneticButton>
        </View>

        <View style={styles.card}>
          <AppText variant="subtitle">4. Tap Pill Glide • 5. Skeleton Handoff • 6. Button to Progress</AppText>
          <AnimatedSegmentedControl
            options={[
              { key: 'all', label: 'All' },
              { key: 'pool', label: 'Pool' },
              { key: 'scheduled', label: 'Scheduled' },
            ]}
            selectedKey={segmentKey}
            onSelect={setSegmentKey}
            forceReducedMotion={reducedMode}
            testIDPrefix="motion-lab-seg"
          />
          <AppButton
            label={skeletonLoading ? 'Reveal Content' : 'Show Skeleton'}
            variant="secondary"
            onPress={() => setSkeletonLoading((s) => !s)}
          />
          <SkeletonHandoff
            loading={skeletonLoading}
            skeletonHeight={54}
            forceReducedMotion={reducedMode}
          >
            <View style={styles.revealedBox}>
              <AppText variant="bodySmall">Loaded restaurant card content (no layout jump)</AppText>
            </View>
          </SkeletonHandoff>
          <MorphingProgressButton
            label="Place Demo Order"
            state={morphState}
            onPress={() => {
              setMorphState((prev) =>
                prev === 'idle'
                  ? 'processing'
                  : prev === 'processing'
                    ? 'success'
                    : prev === 'success'
                      ? 'failure'
                      : 'idle',
              );
            }}
            forceReducedMotion={reducedMode}
            testID="motion-lab-morph"
          />
        </View>

        <View style={styles.card}>
          <AppText variant="subtitle">7. Origin-Aware Menu • 8. Search Expand • 9. Velocity Tilt</AppText>
          <View ref={menuTriggerRef} collapsable={false}>
            <AppButton
              label={`Sort: ${menuChoice}`}
              variant="secondary"
              onPress={() => {
                menuTriggerRef.current?.measureInWindow?.((x, y, width, height) => {
                  setMenuAnchor({ x, y, width, height });
                  setMenuVisible(true);
                });
                setMenuVisible(true);
              }}
            />
          </View>
          <AppButton
            label="Test Search Expand Route"
            variant="outline"
            onPress={() => router.push('/search')}
          />
          <VelocityTiltCard forceReducedMotion={reducedMode} style={styles.tiltBox}>
            <AppText variant="bodySmall">Swipe horizontally for clamped velocity tilt (±3.5°)</AppText>
          </VelocityTiltCard>
        </View>

        <View style={styles.card}>
          <AppText variant="subtitle">10. Liquid Heart • 11. Cross-Fade Icons • 12. Expand Element</AppText>
          <View style={styles.row}>
            <View style={styles.darkCircle}>
              <AnimatedFavouriteButton
                isFavorite={heartLiked}
                onToggle={() => setHeartLiked((v) => !v)}
                accessibilityLabel="Toggle liquid heart"
                forceReducedMotion={reducedMode}
                testID="motion-lab-heart"
              />
            </View>
            <AnimatedPressable
              onPress={() => setIconActive((v) => !v)}
              style={styles.iconBtn}
              testID="motion-lab-icon"
            >
              <AnimatedIconTransition
                active={iconActive}
                activeName="close"
                inactiveName="search"
                rotateOnToggle
                forceReducedMotion={reducedMode}
              />
            </AnimatedPressable>
            <AppButton
              label={expandedElement ? 'Collapse Card' : 'Expand Card'}
              variant="secondary"
              onPress={() => setExpandedElement((v) => !v)}
            />
          </View>
          {expandedElement ? (
            <View style={styles.revealedBox}>
              <AppText variant="bodySmall">Expanded restaurant/dish continuity panel</AppText>
            </View>
          ) : null}
        </View>

        <View style={styles.card}>
          <AppText variant="subtitle">13. Rubber Band • 14. Masked Reveal • 15. Stage Focus • 16. Fitts's Law</AppText>
          <ElasticScrollContainer forceReducedMotion={reducedMode} style={styles.tiltBox}>
            <AppText variant="bodySmall">Drag horizontally for elastic rubber-band resistance</AppText>
          </ElasticScrollContainer>
          <View style={styles.row}>
            <AppButton
              label="Toggle Mask"
              variant="secondary"
              onPress={() => setMaskVisible((v) => !v)}
            />
            <AppButton
              label="Toggle Focus"
              variant="secondary"
              onPress={() => setStagedFocus((v) => !v)}
            />
          </View>
          <MaskedReveal visible={maskVisible} forceReducedMotion={reducedMode}>
            <StagedFocusContainer focused={stagedFocus} forceReducedMotion={reducedMode}>
              <View style={[styles.revealedBox, stagedFocus && styles.focusedBox]}>
                <AppText variant="bodySmall">48dp minimum touch targets & staged checkout focus</AppText>
              </View>
            </StagedFocusContainer>
          </MaskedReveal>
        </View>

        <View style={styles.card}>
          <AppText variant="subtitle">Phase 15C: Spatial Continuity & Fallback Architecture</AppText>
          <AppText variant="caption" color={colors.text.secondary}>
            Search Expand uses Measured Overlay (`useMeasuredElement` + `SpatialTransitionOverlay`) with immediate `fade_from_bottom` fallback when geometry is unavailable. Native `sharedTransitionTag` is intentionally omitted.
          </AppText>
          <View style={styles.row}>
            <AnimatedNumber
              value={labAmount}
              formatter={(v) => `₹${v}`}
              forceReducedMotion={reducedMode}
              testID="motion-lab-number"
            />
            <AppButton
              label="Toggle ₹249 / ₹199"
              size="sm"
              variant="secondary"
              onPress={() => setLabAmount((v) => (v === 249 ? 199 : 249))}
            />
          </View>
          <AppButton
            label="Test Search Expand Continuity"
            variant="outline"
            onPress={() => router.push('/search')}
          />
        </View>

        <View style={styles.card}>
          <AppText variant="subtitle">Phase 15E: UX & Premium Motion Principles</AppText>
          <AppText variant="caption" color={colors.text.secondary}>
            Popover 0.95→1.00 • Enter 220ms / Exit 130ms • Ease-in-out moves • Critically damped everyday springs
          </AppText>
          <View style={styles.row}>
            <BadgePill kind="SALE" />
            <BadgePill kind="BESTSELLER" />
            <BadgePill kind="STUDENT_PICK" />
          </View>
          <StaggeredRow index={0}>
            <View style={styles.revealedBox}>
              <AppText variant="caption">StaggeredRow (initial visible rows only, 35ms step)</AppText>
            </View>
          </StaggeredRow>
          <AppButton
            label="Trigger Undo Snackbar (5s)"
            size="sm"
            variant="secondary"
            onPress={() => setUndoVisible(true)}
          />
        </View>

        <FadeSweep direction="bottom">
          <ColourStackCard tone="campus">
            <View style={{ gap: spacing.sm }}>
              <AppText variant="subtitle" color={palette.text.primary}>
                Phase 16A.2: Visual Depth, Scribbles & Dark Mode
              </AppText>
              <BlueScribble width={110} height={10} color={palette.scribble.primary} />
              <LogoCover compact title="ZestFlow" subtitle="Concentric Radius • Alpha Borders • Colour Stack" />
              <DeliveryLoader message="Great food takes good timing" forceReducedMotion={reducedMode} />
              <AnimatedSegmentedControl
                options={[
                  { key: 'light', label: 'Light' },
                  { key: 'dark', label: 'Dark' },
                  { key: 'system', label: 'System' },
                ]}
                selectedKey={appearanceMode}
                onSelect={(next) => setAppearanceMode(next as 'light' | 'dark' | 'system')}
              />
              <MaskedEdgeContainer fadeWidth={20}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs, paddingHorizontal: spacing.md }}>
                  <BadgePill kind="SALE" />
                  <BadgePill kind="BESTSELLER" />
                  <BadgePill kind="SPECIAL_OFFER" />
                  <BadgePill kind="STUDENT_PICK" />
                  <BadgePill kind="VALUE_MEAL" />
                </ScrollView>
              </MaskedEdgeContainer>
            </View>
          </ColourStackCard>
        </FadeSweep>
      </ScrollView>

      <UndoSnackbar
        visible={undoVisible}
        message="Demo item removed from cart."
        onUndo={() => setUndoVisible(false)}
        onDismiss={() => setUndoVisible(false)}
        testID="motion-lab-undo"
      />

      <OriginAwareMenu
        visible={menuVisible}
        anchor={menuAnchor}
        options={[
          { id: 'relevance', label: 'Relevance', selected: menuChoice === 'relevance' },
          { id: 'rating', label: 'Rating 4.0+', selected: menuChoice === 'rating' },
          { id: 'eta', label: 'Fastest ETA', selected: menuChoice === 'eta' },
        ]}
        onSelect={setMenuChoice}
        onClose={() => setMenuVisible(false)}
        forceReducedMotion={reducedMode}
      />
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
  card: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  magneticPill: {
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  revealedBox: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.status.successBg,
  },
  focusedBox: {
    borderWidth: 1.5,
    borderColor: colors.brand.primary,
  },
  tiltBox: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.brand.primaryTint,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flexWrap: 'wrap',
  },
  darkCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.brand.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
