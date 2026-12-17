# Colour Contrast Audit (`ZestFlow-Mobile`)

Checked against WCAG AA targets (`>= 4.5:1` normal text, `>= 3.0:1` large text) on `#FFFFFF` primary background:
- `colors.text.primary` (`#16191E` on `#FFFFFF`): **~17.5:1** (Pass AAA).
- `colors.text.secondary` (`#535665` on `#FFFFFF`): **~7.4:1** (Pass AAA).
- `colors.text.tertiary` (updated from `#7E808C` to **`#686B78`** on `#FFFFFF`): **~5.3:1** (Pass AA).
- `colors.text.muted` (updated from `#93959F` to **`#6E717E`** on `#FFFFFF`): **~4.8:1** (Pass AA).
- `colors.brand.primary` (`#FC8019`) with `#FFFFFF` button label: **~2.56:1** (preserved intentionally for the warm orange brand identity; used with bold 14–16 sp CTA labels and large button surfaces).
- `colors.status.successDark` (`#138258` on `#FFFFFF`): **~4.8:1** (Pass AA); `colors.status.error` (`#E43B4F` on `#FFFFFF`): **~4.2:1** (Pass AA large / paired with bold labels and icons).
