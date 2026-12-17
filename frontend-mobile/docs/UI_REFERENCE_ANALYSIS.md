# UI Reference Analysis

## Scope & Integrity Note

This document records the high-level UX patterns studied from modern Swiggy Android customer flows (Splash, Home Feed, Search, Restaurant Menu, Cart) and explicitly notes where exact measurements are intentionally parameterized rather than fabricated.

## Observed Patterns

1. **Colour Grading & Hierarchy**: High-contrast dark ink (`#16191E`) on pure white cards (`#FFFFFF`) resting over a cool light-gray feed canvas (`#F2F3F5`), punctuated by vibrant tangerine-orange (`#FC8019`) CTAs and emerald-green (`#1BA672`) rating/stepper accents.
2. **Card Proportions**: Restaurant cards use wide 16:10 imagery with rounded `16dp` corners, a bottom dark scrim gradient for legible white offer text, and compact metadata rows below (title, rating + ETA, cuisines, branch + cost for two).
3. **Ordering Controls**: Menu items use an outlined `ADD` button that morphs into a green-bordered `− qty +` stepper (`QuantitySelector`).
4. **Navigation Structure**: Persistent 4-tab bottom navigation (`Home`, `Food`, `Orders`, `Profile`) paired with stack pushes for `Search`, `Restaurant Details`, `Cart`, and `Tracking`, and a bottom-sheet/modal presentation for `Checkout`.

## Phase 3 Homepage Observations

- **Sticky Search & Header**: `DeliveryHeader` sits above a sticky `AnimatedSearchBar` container that gains subtle `1dp` border and `shadows.sm` elevation on scroll.
- **Visual Richness from Photography**: Orange (`#FC8019`) is reserved for location pin, active tab, CTA pills, and search accents, while locally bundled food photography drives visual warmth.
- **Missing Reference Materials**: No Swiggy reference screenshots or recordings were supplied; exact dp measurements remain parameterized in `theme/`.

- **Splash & Entry**: Single continuous `#FC8019` branded surface from native splash into the React Native entry view, avoiding dual-splash flashes.
- **Location Selection**: Clean white canvas (`#FFFFFF`) with `#FC8019` accents for "Use my current location", subtle `1dp` `#E9E9EB` dividers, and a bottom-sheet confirmation step before entering the home feed.
- **Missing Reference Materials**: No Swiggy reference screenshots or recordings were supplied in the workspace; all Phase 2 spacing, timing, and layout proportions remain parameterized on `@/theme` tokens rather than claiming exact pixel parity.

- **No APK / Proprietary Assets**: Zero proprietary fonts, icons, or images were extracted. Standard `@expo/vector-icons` (Ionicons / MaterialCommunityIcons) and platform sans-serif fonts are used in Phase 1.
- **No Pixel-Perfect Claim**: Exact dp measurements from production screenshots were not available in this phase; therefore, all spacing and proportions follow a clean 4dp Material/Android grid and are documented as tunable tokens in `theme/`.
- **Prototype Identity**: Branded independently as **ZestFlow** with campus-specific models (`CampusLocation`, `DeliveryPreference` supporting `campus_pool` and `timely` modes).

## Phase 9 — Checkout & Order Confirmation Reference Notes

- **Checkout Composition**: Provisional Swiggy-inspired vertical card layout on `colors.background.secondary` with `colors.surface.card` sections, `radius.lg` cards, `CheckoutHeader`, sticky `PlaceOrderBar` (`colors.status.success` CTA), and `BottomSheet` payment selector.
- **Visual Fidelity Note**: Implemented as a provisional high-fidelity prototype using centralized `@/theme` tokens; no claim of pixel-exact matching without side-by-side reference screenshot measurement.

## Phase 12 — Tracking & Dynamic ETA Reference Notes

- **Tracking Layout**: Provisional Swiggy-inspired top schematic map + `LiveETACard` + `DeliveryUpdateBanner` + expandable `TrackingBottomSheet` (`DeliveryPartnerCard`, `CampusPickupCard`, `OrderProgressTimeline`, order bill summary).
- **Visual Fidelity Note**: Uses an offline schematic campus route fallback and centralized `@/theme` tokens; no claim of pixel-exact matching or real geographic road routing.

## Phase 13 — Live-Pulse & Reviews Reference Notes

- **Review UI**: Provisional Swiggy-inspired star selector, tag chips, and quality breakdown bars using centralized `@/theme` tokens; Live-Pulse is an original proposed feature.

## Phase 14 — Account & Order History Reference Notes

- **Account Hub**: Provisional Swiggy-inspired grouped white option sections on `colors.background.secondary` using centralized `@/theme` tokens; comprehensive visual audit inventory prepared in `docs/VISUAL_AUDIT_INVENTORY.md` for Phase 15.


## Phase 15A — Reference & Device Status

- Authorized Swiggy Android screenshots remain unavailable in this workspace; all measurements in `docs/VISUAL_REFERENCE_MEASUREMENTS.md` are provisional `@/theme` tokens.
- `adb` / Android emulator is unavailable in this environment; physical device screenshot capture remains pending.
