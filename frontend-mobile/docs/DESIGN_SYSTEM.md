# ZestFlow-Mobile Design System

## Overview

All visual tokens are centralized under `theme/` (`colors.ts`, `typography.ts`, `spacing.ts`, `radius.ts`, `shadows.ts`, `animations.ts`, and `index.ts`). Components must import tokens from `@/theme` rather than hardcoding hex values, font sizes, or spacing numbers.

## Colour Tokens

| Token | Value | Usage |
| :--- | :--- | :--- |
| `colors.brand.primary` | `#FC8019` | Primary CTAs, active tab tint, brand accents |
| `colors.brand.primaryDark` | `#E06B0A` | Pressed / high-contrast orange accent |
| `colors.brand.secondary` | `#1C1C1C` | Secondary dark CTAs and dark surface highlights |
| `colors.brand.accentBlue` | `#256FEF` | Inline offer badges and deal highlights |
| `colors.background.primary` | `#FFFFFF` | Screen canvas, cards, modals |
| `colors.background.secondary` | `#F2F3F5` | Feed canvas behind elevated cards |
| `colors.text.primary` | `#16191E` | Primary headings and dish titles |
| `colors.text.secondary` | `#535665` | Subtitles, rating counts, descriptions |
| `colors.text.tertiary` | `#7E808C` | Captions, distances, muted metadata |
| `colors.status.success` | `#1BA672` | 4.0+ rating badges, ADD/stepper controls, veg accents |
| `colors.status.error` | `#E43B4F` | Error states and non-veg dietary indicator |

## Typography Scale

Uses platform-native sans-serif (`sans-serif` / `sans-serif-medium` on Android, `System` on iOS) until licensed custom geometric fonts are bundled in `assets/fonts/`.

- `display`: 28sp / 34lh, ExtraBold (`800`)
- `h1`: 24sp / 30lh, ExtraBold (`800`)
- `h2`: 20sp / 26lh, Bold (`700`)
- `h3`: 18sp / 24lh, Bold (`700`)
- `title`: 16sp / 22lh, Bold (`700`)
- `subtitle`: 14sp / 20lh, Semibold (`600`)
- `body`: 14sp / 20lh, Regular (`400`)
- `bodySmall`: 13sp / 18lh, Regular (`400`)
- `caption`: 12sp / 16lh, Regular (`400`)
- `overline`: 10sp / 14lh, ExtraBold (`800`), uppercase tracking

## Spacing, Radius, and Viewports

- **4dp Base Grid**: `xxs: 2`, `xs: 4`, `sm: 8`, `md: 12`, `base: 16`, `lg: 20`, `xl: 24`, `xxl: 32`.
- **Target Android Viewports**: `360dp` (compact), `393dp` (standard), `412dp` (large), `430dp` (extraLarge).
- **Border Radii**: `xs: 4`, `sm: 8`, `md: 12`, `lg: 16`, `xl: 20`, `pill: 9999`.

## Phase 3 Token Usage

- **Homepage Feed**: Uses `colors.background.primary` (`#FFFFFF`) for the sticky header and `colors.background.secondary` (`#F2F3F5`) behind elevated cards, separated by `layout.sectionGap` (`24dp`).
- **Banner & Card Proportions**: `imageAspectRatios.banner` (`2.1`), `imageAspectRatios.restaurantCard` (`16 / 10`), and `imageAspectRatios.square` (`1`) for category discovery circles.

## Phase 9 Checkout & Order Tokens

- Checkout & Order Confirmation surfaces use `colors.surface.card` on `colors.background.secondary` with `colors.border.subtle`, `radius.lg`/`radius.xl`, and `shadows.sm`/`shadows.md`.
- Primary Place Demo Order CTA uses `colors.status.success` with `colors.text.inverse` text (`typographyVariants.button`).
- Simulated/Demo badges use `colors.brand.primaryTint` (`DEMO`) and `colors.status.infoBg` (`SIMULATED`).

## Phase 10 Campus Pool Tokens

- Campus Pool savings banners and badges use `colors.status.successBg` with `colors.status.successDark` text (`typographyVariants.badge` / `captionBold`).
- Quote review warnings use `colors.brand.goldTint` with `colors.brand.gold` border.

## Phase 11 Timely Ordering Tokens

- Scheduled delivery badges and selected date/slot pills use `colors.brand.primaryTint`, `colors.brand.primary`, and `colors.brand.primaryDark`.
- Unavailable time slots use `colors.surface.muted` with dashed `colors.border.subtle` borders, lock icon, and `"Unavailable"` label.

## Phase 12 Tracking Tokens

- Schematic map canvas uses `#F6F7FA` with `#E7E9F0` grid lines, `colors.status.success` completed segments, `colors.brand.primaryLight` remaining segments, and `colors.brand.primary` rider pin.
- Scheduled risk badges use `colors.status.successBg` (`On Track`), `colors.brand.goldTint` (`Possible Delay`), and `colors.status.errorBg` (`Expected Late Arrival`).

## Phase 13 Live-Pulse & Review Tokens

- Active star ratings use `colors.brand.primary`; Live-Pulse 48h score highlights use `colors.status.successDark`; window pill uses `colors.brand.primaryTint`.
- Quality breakdown bars use `colors.status.success` (>= 3.8), `colors.brand.primary` (>= 2.8), and `colors.status.error` (< 2.8), paired with numeric labels.

## Phase 14 Account & Settings Tokens

- Account sections use `colors.surface.card` with `colors.border.subtle` 1px row dividers, `radius.lg`, and `shadows.sm`.
- Profile avatars use `colors.brand.primaryTint` with `colors.brand.primaryDark` initials or icons.


## Phase 15 — Motion Tokens & Microinteraction Extensions

`theme/animations.ts` now defines:
- `motionDurations`: `instant` (`90ms`), `micro` (`150ms`), `component` (`240ms`), `screen` (`320ms`), `expansion` (`400ms`).
- `gestureResistance`: `panThreshold` (`10`), `tiltMaxDegrees` (`6`), `elasticDamping` (`0.35`), `magneticMaxOffset` (`6`).
- `staggerIntervals`: `fast` (`35ms`), `normal` (`55ms`), `relaxed` (`80ms`).
- `fittsTargets`: `minimumTouchSize` (`48`), `compactTouchSize` (`44`), `comfortableHitSlop` (`12`).
- `interactionScales`: includes `squashToggle` and `heartPop` scales for tactile press and selection feedback.

See `docs/MOTION_DESIGN_SYSTEM.md` and `docs/ANIMATION_COMPONENT_LIBRARY.md` for component-level usage and reduced-motion fallbacks.


## Phase 15A — Inter Typography, Layout & Iconography Extensions

- Added `theme/layout.ts` (`touchTargets.minSize = 48`, `bottomSheetTokens`, `viewports`) and `theme/icons.ts` (`iconFamily = 'Ionicons'`, `iconPairings`).
- Switched `theme/typography.ts` from platform defaults to bundled `Inter` (`@expo-google-fonts/inter`, OFL 1.1) and added `price` and `etaDisplay` (`tabular-nums`) variants.
- Aligned `colors.background.secondary` to `#F5F5F7` and `colors.border.subtle` to `#E8E8EB`.


## Phase 15B — Application-Wide Motion & AnimatedNumber

- Added `AnimatedNumber` (`components/motion/AnimatedNumber.tsx`) using `tabularNumsStyle` and `useEffectiveReducedMotion()` for cart, checkout, and live ETA displays.
- Connected `OriginAwareMenu`, `MorphingProgressButton`, `AnimatedFavouriteButton`, and `MaskedReveal` across order history, profile/address editing, restaurant headers, order confirmation, and Live-Pulse breakdown.


## Phase 15D — WCAG AA Text Contrast Refinement

- Updated `colors.text.tertiary` to `#686B78` (~5.3:1 on `#FFFFFF`) and `colors.text.muted` to `#6E717E` (~4.8:1 on `#FFFFFF`) to satisfy WCAG AA `4.5:1` contrast for normal text.


## Phase 15E — UX Components & Non-Bouncing Motion Tokens

- Added `StickyActionBar`, `BadgePill`, `UndoSnackbar`, and `StaggeredRow`.
- Added `popoverScales` (`0.95` initial), `popoverEnter` (`220ms`), `popoverExit` (`130ms`), `easings.easeInOut`, and `springs.everyday` (`overshootClamping: true`) in `theme/animations.ts`.
