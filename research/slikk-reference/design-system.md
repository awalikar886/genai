# Slikk Reference: Design System Specification

## 1. Color Palette Tokens

| Token Name | Hex Code | Purpose & Observed Usage | Status |
|---|---|---|---|
| `--color-primary-black` | `#0A090A` / `#000000` | Primary buttons, active tabs, header bar, footer, text | CONFIRMED |
| `--color-primary-white` | `#FFFFFF` | Background cards, button text on black, clean surfaces | CONFIRMED |
| `--color-canvas-bg` | `#F3F4F6` | Outer background, light neutral dividers | CONFIRMED |
| `--color-surface-soft` | `#F4F4F4` | Search inputs, spec header tabs, trust badges | CONFIRMED |
| `--color-ice-blue` | `#CCE7FF` | Top express benefits marquee ticker | CONFIRMED |
| `--color-ticker-text` | `#0F172A` | Marquee ticker text | CONFIRMED |
| `--color-accent-amber` | `#FACC15` / `#FCD34D` | Rotating "TRY & BUY" / "Instant Refund" feature pill | CONFIRMED |
| `--color-accent-green` | `#47802B` | Discount ribbons and "% OFF" savings callouts | CONFIRMED |
| `--color-coupon-mint` | `#E6FAF3` | PDP coupon highlight pill background | CONFIRMED |
| `--color-coupon-text` | `#065F46` | PDP coupon highlight text | CONFIRMED |
| `--color-accent-maroon` | `#9D2449` / `#9F2B48` | "Mega Savings" badge, coupon "APPLY", active delivery border | CONFIRMED |
| `--color-accent-pink` | `#FCECEF` | Cart address prompt background | CONFIRMED |
| `--color-text-primary` | `#0A090A` | Headings, titles, prices | CONFIRMED |
| `--color-text-muted` | `#737373` | Subtitles, inactive navigation, descriptions | CONFIRMED |
| `--color-text-strike` | `rgba(10,9,10,0.6)` | Strikethrough MRP pricing | CONFIRMED |
| `--color-border-card` | `#D7D7D7` | Product image borders | CONFIRMED |
| `--color-border-subtle` | `#E5E7EB` | Dividers, card boundaries, input strokes | CONFIRMED |

---

## 2. Typography System

- **Primary Font Family**: `'Work Sans'`, `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif` [CONFIRMED]
- **Display / Express Font**: Clean geometric bold sans-serif with tight tracking (`letter-spacing: -0.02em`)
- **Type Scale**:
  - `Hero Display`: `28px - 34px` / `line-height: 1.15` / `font-weight: 800`
  - `Section Heading`: `18px - 22px` / `line-height: 1.25` / `font-weight: 700`
  - `Product Brand`: `12px - 13px` / `text-transform: uppercase` / `font-weight: 700` / `letter-spacing: 0.05em`
  - `Product Title`: `12px - 14px` / `font-weight: 400` / `line-height: 1.3`
  - `Price Display`: `14px - 18px` / `font-weight: 700`
  - `Badges & Microcopy`: `10px - 11px` / `font-weight: 700` / `text-transform: uppercase`
  - `Body & Description`: `13px - 15px` / `line-height: 1.5` / `color: #4b5563`

---

## 3. Shapes, Radii & Shadows

- **Border Radius**:
  - Full Pills (`9999px`): CTAs, badges, search bar, circular size pills, floating cart capsule.
  - Cards (`12px` - `16px`): Product cards, cart cards, banner tiles.
  - Image Corners (`8px`): Product card images, cart thumbnails.
  - Badges (`4px` - `6px`): Discount tags, stock indicators.
- **Shadows**:
  - `shadow-sm`: `0 1px 2px 0 rgba(0, 0, 0, 0.05)`
  - `shadow-md`: `0 4px 12px -2px rgba(0, 0, 0, 0.08)`
  - `shadow-float`: `0 10px 25px -5px rgba(0, 0, 0, 0.25)` (used for floating cart pill and chat widget)
