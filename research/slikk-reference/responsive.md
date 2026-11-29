# Slikk Reference: Responsive Behavior Analysis

## 1. Tested Viewports
The reference was inspected across five standard viewport dimensions:
1. **1440 x 900** (Large Desktop)
2. **1366 x 768** (Normal Desktop / Laptop)
3. **768 x 1024** (Tablet Portrait)
4. **390 x 844** (Modern Mobile - iPhone 14/15)
5. **360 x 800** (Standard Android Mobile)

## 2. Desktop Behavior (`1440x900` & `1366x768`)
- **Shell Layout**: In Slikk's live web app, desktop view centers a mobile-app shell (`480px` max-width container) over an outer gray canvas (`#F3F4F6`). [CONFIRMED]
- **Desktop Companion Widget**: Fixed in the bottom-right corner of the desktop gutter:
  - Cream/white floating QR card: `Switch to the app · 60 min delivery • Instant refunds` with QR code and App Store / Google Play badges. [CONFIRMED]
- **Adaptive E-Commerce Enhancement for our Project**:
  - While Slikk constrains to a `480px` app shell, a modern desktop shopping experience benefits from expanding the header, banner, and product grid into a full-width responsive layout (e.g. 4-column product grid on desktop, 3-column on tablet, 2-column on mobile) while strictly adopting Slikk's exact design language, color tokens, typography, badges, pills, and card proportions.

## 3. Tablet Portrait (`768x1024`)
- Shell smoothly transitions between mobile full-bleed and structured container.
- Product grid adjusts to 3 columns.
- Sticky navigation maintains tap-friendly 44px+ touch targets.

## 4. Mobile Devices (`390x844` & `360x800`)
- Full viewport width (`100vw`, edge-to-edge). [CONFIRMED]
- 2-column product card grid with `8px - 10px` gap. [CONFIRMED]
- Floating desktop QR widget is completely hidden. [CONFIRMED]
- Top black download notification strip is visible with dismiss button. [CONFIRMED]
- Bottom navigation bar is anchored to the screen bottom (`fixed bottom-0`). [CONFIRMED]
- Horizontal scroll lists for categories and hero banners have touch momentum scrolling (`-webkit-overflow-scrolling: touch`). [CONFIRMED]
