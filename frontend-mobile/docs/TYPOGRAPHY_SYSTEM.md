# Typography System (`ZestFlow-Mobile`)

## Font Family & Licensing

- **Selected Font Family**: **Inter** (`@expo-google-fonts/inter`, weights `400 Regular`, `500 Medium`, `600 SemiBold`, `700 Bold`, `800 ExtraBold`).
- **License**: SIL Open Font License 1.1 (openly licensed, bundled locally in the app package; no proprietary APK fonts extracted).
- **Loading**: Loaded asynchronously in `app/_layout.tsx` via `useFonts` from `@expo-google-fonts/inter` with platform sans-serif fallback so rendering never stalls or flashes blank screens.

## Type Scale (`theme/typography.ts`)

| Variant | Font Family | Size | Line Height | Weight | Notes |
|---|---|---:|---:|---|---|
| `display` | `Inter_800ExtraBold` | `28 sp` | `34 sp` | `800` | Hero headings |
| `etaDisplay` | `Inter_800ExtraBold` | `28 sp` | `34 sp` | `800` | `tabular-nums` for live ETA |
| `h1` | `Inter_800ExtraBold` | `24 sp` | `30 sp` | `800` | Screen headings |
| `h2` | `Inter_700Bold` | `20 sp` | `26 sp` | `700` | Section headings |
| `h3` | `Inter_700Bold` | `18 sp` | `24 sp` | `700` | Restaurant names |
| `title` | `Inter_600SemiBold` | `16 sp` | `22 sp` | `600` | Food item names |
| `price` | `Inter_600SemiBold` | `16 sp` | `22 sp` | `600` | `tabular-nums` for ₹ alignment |
| `subtitle` | `Inter_500Medium` | `14 sp` | `20 sp` | `600` | Subheadings |
| `body` / `bodyMedium` | `Inter_400Regular` / `500` | `14 sp` | `20 sp` | `400` / `500` | Primary copy |
| `bodySmall` | `Inter_400Regular` | `13 sp` | `18 sp` | `400` | Supporting copy |
| `caption` / `captionBold` | `Inter_400Regular` / `500` | `12 sp` | `16 sp` | `400` / `700` | Metadata & labels |
| `badge` / `overline` | `Inter_600SemiBold` / `700` | `10 sp` | `14 sp` | `600` / `800` | Compact pills & overlines |
| `button` | `Inter_700Bold` | `14 sp` | `20 sp` | `700` | Primary/secondary CTAs |
