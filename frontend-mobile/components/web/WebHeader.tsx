import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { useAppTheme } from '@/hooks/useAppTheme';
import {
  useCartStore,
  useConnectionStore,
  useLocationStore,
  useOrderStore,
  useProfileStore,
} from '@/stores';
import { colors, radius, spacing } from '@/theme';
import {
  getWebHorizontalPadding,
  webBreakpoints,
  webLayout,
  webShadows,
  webTransition,
} from './WebTokens';

interface NavLinkProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  active?: boolean;
  badgeText?: string;
  badgeColor?: string;
  showDot?: boolean;
  onPress: () => void;
}

function HeaderNavLink({
  icon,
  label,
  active,
  badgeText,
  badgeColor = colors.brand.primary,
  showDot,
  onPress,
}: NavLinkProps) {
  const { palette } = useAppTheme();
  const [hovered, setHovered] = useState(false);
  const accentColor = active || hovered ? colors.brand.primary : palette.text.primary;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={[
        styles.navItem,
        webTransition('color, background-color, transform', 150),
        hovered && { backgroundColor: palette.surface.muted },
      ]}
    >
      <View style={styles.navIconWrap}>
        <Ionicons name={icon} size={19} color={accentColor} />
        {showDot ? <View style={styles.activeDot} /> : null}
      </View>
      <AppText
        variant="captionBold"
        color={accentColor}
        style={[styles.navLabel, active && styles.navLabelActive]}
      >
        {label}
      </AppText>
      {badgeText ? (
        <View style={[styles.navBadge, { backgroundColor: badgeColor }]}>
          <AppText variant="badge" color={colors.text.inverse} style={styles.navBadgeText}>
            {badgeText}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

export function WebHeader() {
  const { width } = useWindowDimensions();
  const pathname = usePathname() ?? '';
  const { palette } = useAppTheme();

  const selectedLocation = useLocationStore((s) => s.selectedLocation);
  const cartItems = useCartStore((s) => s.items);
  const orders = useOrderStore((s) => s.orders);
  const profileName = useProfileStore((s) => s.profile.displayName);
  const operatingMode = useConnectionStore((s) => s.operatingMode);

  const [locHovered, setLocHovered] = useState(false);

  const isDesktop = width >= webBreakpoints.desktop;
  const isTabletUp = width >= webBreakpoints.tablet;
  const horizontalPadding = getWebHorizontalPadding(width);

  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const hasActiveOrder = orders.some(
    (o) => o.status !== 'DELIVERED' && o.status !== 'CANCELLED',
  );
  const firstName = profileName?.trim().split(/\s+/)[0] || 'Account';

  return (
    <View
      style={[
        styles.stickyWrapper,
        {
          backgroundColor: palette.surface.card,
          borderBottomColor: palette.border.subtle,
        },
        webShadows.header,
      ]}
    >
      <View
        style={[
          styles.inner,
          {
            maxWidth: webLayout.maxWidthWide,
            paddingHorizontal: horizontalPadding,
            height: isTabletUp ? webLayout.headerHeight : webLayout.mobileHeaderHeight,
          },
        ]}
      >
        {/* Left: Brand Logo + Campus Location Selector */}
        <View style={[styles.leftGroup, !isDesktop && styles.compactLeftGroup]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="ZestFlow Home"
            onPress={() => router.push('/home')}
            style={[styles.brandButton, webTransition('transform', 150)]}
          >
            <View style={styles.logoMark}>
              <Ionicons name="flame" size={20} color={colors.text.inverse} />
            </View>
            <View>
              <View style={styles.brandWordRow}>
                <AppText variant="h3" color={palette.text.primary} style={styles.brandTitle}>
                  ZestFlow
                </AppText>
                <View style={styles.campusChip}>
                  <AppText variant="badge" color={colors.brand.primary} style={styles.campusChipText}>
                    CAMPUS
                  </AppText>
                </View>
              </View>
            </View>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Select delivery location"
            onPress={() => router.push('/location')}
            onHoverIn={() => setLocHovered(true)}
            onHoverOut={() => setLocHovered(false)}
            style={[
              styles.locationPill,
              webTransition('background-color, border-color', 150),
              locHovered && { backgroundColor: palette.surface.muted },
            ]}
          >
            <Ionicons name="location" size={16} color={colors.brand.primary} />
            <AppText
              variant="captionBold"
              color={locHovered ? colors.brand.primary : palette.text.primary}
              numberOfLines={1}
              style={styles.locationLabel}
            >
              {selectedLocation ? selectedLocation.label : 'Select Campus Gate'}
            </AppText>
            {isDesktop && selectedLocation?.campusName ? (
              <AppText
                variant="caption"
                color={palette.text.tertiary}
                numberOfLines={1}
                style={styles.locationZone}
              >
                • {selectedLocation.campusName}
              </AppText>
            ) : null}
            <Ionicons name="chevron-down" size={15} color={colors.brand.primary} />
          </Pressable>
        </View>

        {/* Right: Swiggy-inspired Utility Navigation */}
        {isTabletUp ? (
          <View style={styles.rightNav}>
            <HeaderNavLink
              icon="search-outline"
              label="Search"
              active={pathname.startsWith('/search')}
              onPress={() => router.push('/search')}
            />
            {isDesktop ? (
              <HeaderNavLink
                icon="pricetag-outline"
                label="Offers"
                badgeText="NEW"
                active={pathname.startsWith('/food')}
                onPress={() => router.push('/food')}
              />
            ) : null}
            {isDesktop ? (
              <HeaderNavLink
                icon="help-buoy-outline"
                label="Help"
                active={pathname.startsWith('/help')}
                onPress={() => router.push('/help')}
              />
            ) : null}
            <HeaderNavLink
              icon="receipt-outline"
              label="Orders"
              showDot={hasActiveOrder}
              active={pathname.startsWith('/orders')}
              onPress={() => router.push('/orders')}
            />
            <HeaderNavLink
              icon="person-outline"
              label={firstName}
              active={pathname.startsWith('/profile')}
              onPress={() => router.push('/profile')}
            />
            <HeaderNavLink
              icon="bag-handle-outline"
              label="Cart"
              badgeText={cartCount > 0 ? String(cartCount) : undefined}
              badgeColor={colors.status.success}
              active={pathname.startsWith('/cart') || pathname.startsWith('/checkout')}
              onPress={() =>
                router.push(operatingMode === 'connected' ? '/connected?screen=cart' : '/cart')
              }
            />
          </View>
        ) : (
          <View style={styles.compactRight}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Search"
              onPress={() => router.push('/search')}
              style={styles.compactIconBtn}
            >
              <Ionicons name="search-outline" size={21} color={palette.text.primary} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cart"
              onPress={() =>
                router.push(operatingMode === 'connected' ? '/connected?screen=cart' : '/cart')
              }
              style={styles.compactIconBtn}
            >
              <Ionicons name="bag-handle-outline" size={21} color={palette.text.primary} />
              {cartCount > 0 ? (
                <View style={styles.compactCartBadge}>
                  <AppText variant="badge" color={colors.text.inverse} style={styles.navBadgeText}>
                    {cartCount}
                  </AppText>
                </View>
              ) : null}
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stickyWrapper: {
    width: '100%',
    borderBottomWidth: 1,
    zIndex: 50,
  },
  inner: {
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    flexShrink: 1,
    minWidth: 0,
  },
  compactLeftGroup: {
    gap: spacing.sm,
  },
  brandButton: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  logoMark: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandWordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandTitle: {
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  campusChip: {
    backgroundColor: colors.brand.primaryTint,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
  campusChipText: {
    fontWeight: '800',
    fontSize: 9,
    letterSpacing: 0.6,
  },
  locationPill: {
    flexShrink: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    borderRadius: radius.md,
    maxWidth: 290,
  },
  locationLabel: {
    fontWeight: '700',
    textDecorationLine: 'underline',
    flexShrink: 1,
  },
  locationZone: {
    flexShrink: 1,
  },
  rightNav: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
  },
  navIconWrap: {
    position: 'relative',
  },
  activeDot: {
    position: 'absolute',
    top: -2,
    right: -3,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.status.success,
  },
  navLabel: {
    fontWeight: '600',
    fontSize: 15,
  },
  navLabelActive: {
    fontWeight: '700',
  },
  navBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  navBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  compactRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  compactIconBtn: {
    padding: 8,
    position: 'relative',
  },
  compactCartBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.status.success,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
});
